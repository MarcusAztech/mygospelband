"""Converte três das cinco redes do lv-chordia 1.1.0 (MIT) em modelos/acordes.onnx, com a média delas e em meia precisão.

pip install lv-chordia==1.1.0 torch onnx onnxruntime audioop-lts
python converter-acordes.py ../modelos/acordes.onnx

Os pesos do lv-chordia são pickles: confira a origem do pacote antes, porque abrir um pickle roda código.
"""
import os,sys,warnings
import numpy as np
import torch
warnings.filterwarnings('ignore')
import torch.nn.functional as F
_tl=torch.load;torch.load=lambda *a,**k:_tl(*a,**{**k,'weights_only':False})
from lv_chordia.chordnet_ismir_naive import ChordNet
from lv_chordia.chord_recognition import MODEL_NAMES
from lv_chordia.mir.nn.train import NetworkInterface
import onnx,onnxruntime as ort; from onnx import numpy_helper as nh,helper as oh,TensorProto as TP
K=3
nets=torch.nn.ModuleList([NetworkInterface(ChordNet(None),m,load_checkpoint=False).net.cpu().eval() for m in MODEL_NAMES[:K]])
def nz(v): m=v.mean((2,3),keepdim=True); return (v-m)/torch.sqrt(((v-m)**2).mean((2,3),keepdim=True)+1e-5)
class W(torch.nn.Module):
    def __init__(s): super().__init__(); s.nets=nets
    def um(s,n,x):
        f=n.audio_feature_block; x=x.unsqueeze(1)
        for g,p in ((('1a','1b','1c'),f.pool1),(('2a','2b','2c'),f.pool2),(('3a','3b'),f.pool3),(('4a','4b'),None)):
            for k in g: x=F.selu(nz(getattr(f,'conv'+k)(x)))
            if p is not None: x=p(x)
        z=torch.zeros(2,1,96); y=n.final_fc1(n.lstm1(x.permute(0,2,1,3).flatten(2),(z,z))[0])
        return torch.cat([torch.softmax(t,-1) for t in torch.split(y,[73,13,4,4,3,3],-1)],-1)
    def forward(s,x): return sum(s.um(n,x) for n in s.nets)/len(s.nets)
w=W(); C=np.random.default_rng(0).random((1,400,252),np.float32)
torch.onnx.export(w,(torch.randn(1,400,252),),'/tmp/acordes-inteiro.onnx',input_names=['retrato'],output_names=['chances'],dynamic_axes={'retrato':{1:'t'},'chances':{1:'t'}},opset_version=17,dynamo=False)
m=onnx.load('/tmp/acordes-inteiro.onnx'); ini=[];ex=[]
for t in m.graph.initializer:
    a=nh.to_array(t)
    if a.dtype==np.float32 and a.size>64: ini.append(nh.from_array(a.astype(np.float16),t.name+'_h')); ex.append(oh.make_node('Cast',[t.name+'_h'],[t.name],to=TP.FLOAT))
    else: ini.append(t)
del m.graph.initializer[:]; m.graph.initializer.extend(ini); N=ex+list(m.graph.node); del m.graph.node[:]; m.graph.node.extend(N)
for n in m.graph.node: n.doc_string=''
onnx.checker.check_model(m); onnx.save(m,sys.argv[1]); o=sys.argv[1]
s=ort.InferenceSession(o); y=s.run(None,{'retrato':C})[0][0]
with torch.no_grad(): r=w(torch.tensor(C))[0].numpy()
print(os.path.getsize(o),'bytes, maior diferenca para o original:',np.abs(y-r).max())
