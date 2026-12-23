"""Converte o Transkun 2.0.1 (MIT, Yujia Yan) em modelos/piano.onnx e modelos/piano-notas.onnx, guardados em meia precisão.

pip install torch onnx onnxruntime pretty_midi mir_eval
pip download --no-deps transkun==2.0.1 && unzip transkun-2.0.1-py3-none-any.whl -d transkun-aberto
python converter-piano.py transkun-aberto ../modelos

`piano.onnx` lê o retrato do som (feito em src/piano.ts) e devolve o contexto de cada tecla. `piano-notas.onnx` tem as
duas contas pequenas que vêm depois: quanto vale uma nota de um instante a outro, e o acerto fino do começo e do fim.
Os pesos são abertos com weights_only, que não roda código.
"""
import json,math,os,sys,tempfile,types
import numpy as np
import torch
import torch.nn as nn

aberto,saida=sys.argv[1:3]
def mel(n_freqs,f_min,f_max,n_mels,sample_rate):
    f=torch.linspace(0,sample_rate//2,n_freqs);m=lambda x:2595*math.log10(1+x/700)
    p=700*(10**(torch.linspace(m(f_min),m(f_max),n_mels+2)/2595)-1);d=p[1:]-p[:-1];s=p[None]-f[:,None]
    return torch.clamp(torch.min(-s[:,:-2]/d[:-1],s[:,2:]/d[1:]),min=0)
ta=types.ModuleType('torchaudio');ta.functional=types.SimpleNamespace(melscale_fbanks=mel)
sys.modules['torchaudio']=ta;sys.modules['ncls']=types.ModuleType('ncls')
torch.jit.script=lambda f:f
sys.path.insert(0,aberto)
from transkun.ModelTransformer import Config,TransKun
import transkun.LayersTransformer as camadas
camadas.F.scaled_dot_product_attention=lambda q,k,v:torch.softmax(q@k.transpose(-1,-2)/math.sqrt(q.shape[-1]),-1)@v
torch.set_grad_enabled(False)
cfg=Config();pasta=os.path.join(aberto,'transkun/pretrained/')
for k,v in json.load(open(pasta+'2.0.conf'))['Model']['config'].items(): setattr(cfg,k,v)
m=TransKun(cfg);m.load_state_dict(torch.load(pasta+'2.0.pt',map_location='cpu',weights_only=True)['state_dict'])
m.eval().requires_grad_(False);m.backbone.useGradientCheckpoint=False
g=m.framewiseFeatureExtractor.spectrogramExtractor.winGen
print('janelas de src/piano.ts:',torch.sigmoid(g.sigma).tolist(),torch.sigmoid(g.center).tolist())
QUADROS=691
class Contexto(nn.Module):
    def __init__(s): super().__init__();s.b=m.backbone
    # As duas primeiras saídas são os pedais.
    def forward(s,x): return s.b(x,torch.tensor(m.targetMIDIPitch))[0,2:]
class Notas(nn.Module):
    def __init__(s): super().__init__();s.map=m.scorer.map;s.of=m.refinedOFPredictor
    def forward(s,c,p):
        n=m.scorer.size;q,k,d=s.map(c).split([n,n,1],-1)
        return (q/math.sqrt(n))@k.transpose(-1,-2),d.squeeze(-1),s.of(p)
import onnx,onnxruntime as ort
from onnx import TensorProto as TP,helper as oh,numpy_helper as nh
def gravar(nome,mod,entra,nomes,sai,livres):
    with tempfile.TemporaryDirectory() as t:
        f=os.path.join(t,'inteiro.onnx');o=os.path.join(saida,nome)
        torch.onnx.export(mod.eval(),entra,f,input_names=nomes,output_names=sai,dynamic_axes=livres,opset_version=17,dynamo=False)
        # Com pesos de 8 bits o arquivo cai para 20 MB, mas o modelo passa a inventar de 4% a 30% das notas.
        x=onnx.load(f);meios=[];abrir=[]
        for i in x.graph.initializer:
            a=nh.to_array(i)
            if a.dtype==np.float32 and a.size>64:
                meios.append(nh.from_array(a.astype(np.float16),i.name+'_h'));abrir.append(oh.make_node('Cast',[i.name+'_h'],[i.name],to=TP.FLOAT))
            else: meios.append(i)
        nos=abrir+list(x.graph.node);del x.graph.initializer[:];del x.graph.node[:]
        x.graph.initializer.extend(meios);x.graph.node.extend(nos)
        for n in x.graph.node: n.doc_string=''
        onnx.checker.check_model(x);onnx.save(x,o)
        d={k:v.numpy() for k,v in zip(nomes,entra)}
        a,b=(ort.InferenceSession(z).run(None,d) for z in (f,o))
        print(nome,os.path.getsize(o),'bytes, diferença média relativa:',[float(np.abs(i-j).mean()/np.abs(i).mean()) for i,j in zip(a,b)])
torch.manual_seed(0)
gravar('piano.onnx',Contexto(),(torch.rand(1,QUADROS,229,6),),['retrato'],['contexto'],None)
gravar('piano-notas.onnx',Notas(),(torch.randn(3,QUADROS,256),torch.randn(5,768)),['contexto','pontas'],['pares','sozinhas','ajuste'],{'contexto':{0:'teclas'},'pares':{0:'teclas'},'sozinhas':{0:'teclas'},'pontas':{0:'notas'},'ajuste':{0:'notas'}})
