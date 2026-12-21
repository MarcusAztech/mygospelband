import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { decode } from 'jpeg-js';
import { base64ParaBytes, gerarAvatar, LADO } from './avatar-pixel';

export type OrigemFoto = 'camera' | 'galeria';

/** No celular, câmera e galeria são botões separados. */
export const ORIGENS_SEPARADAS = true;

/**
 * Tira ou escolhe a foto (a pessoa recorta o quadrado do rosto), reduz para 16x16 no próprio
 * aparelho e gera o avatar. A foto não sai do celular.
 */
export async function fotoParaAvatar(origem: OrigemFoto = 'galeria'): Promise<string | null> {
  const permissao = origem === 'camera'
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permissao.granted) return null;

  const opcoes: ImagePicker.ImagePickerOptions = {
    mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1,
    cameraType: ImagePicker.CameraType.front,
  };
  const r = origem === 'camera' ? await ImagePicker.launchCameraAsync(opcoes) : await ImagePicker.launchImageLibraryAsync(opcoes);
  const foto = r.canceled ? null : r.assets[0];
  if (!foto) return null;

  try {
    // Garante o quadrado do meio (se o recorte não veio quadrado) e reduz em duas etapas, como no navegador.
    const lado = Math.min(foto.width, foto.height);
    const quadrado = foto.width === foto.height ? [] : [{
      crop: { originX: (foto.width - lado) / 2, originY: Math.max(0, (foto.height - lado) / 2 - lado * 0.08), width: lado, height: lado },
    }];
    const meio = await manipulateAsync(foto.uri, [...quadrado, { resize: { width: 64, height: 64 } }], { format: SaveFormat.PNG });
    const final = await manipulateAsync(meio.uri, [{ resize: { width: LADO, height: LADO } }], { format: SaveFormat.JPEG, compress: 1, base64: true });
    if (!final.base64) return null;
    const img = decode(base64ParaBytes(final.base64), { useTArray: true, formatAsRGBA: true });
    if (img.width !== LADO || img.height !== LADO) return null;
    return gerarAvatar(img.data);
  } catch {
    return null;
  }
}
