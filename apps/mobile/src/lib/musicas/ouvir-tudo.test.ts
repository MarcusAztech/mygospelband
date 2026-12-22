import type { LinkMusica } from '@mgb/contratos';
import { describe, expect, it } from 'vitest';
import { idDoVideo, ouvirTudo } from './ouvir-tudo';

const item = (...links: [LinkMusica['servico'], string][]) => ({ versao: { links: links.map(([servico, url]) => ({ servico, url })) } });

describe('ouvir o repertório no YouTube', () => {
  it('acha o código do vídeo nos endereços comuns', () => {
    for (const url of ['https://youtu.be/abcdefghi_1?si=x', 'https://www.youtube.com/watch?v=abcdefghi_1&list=PL1', 'https://m.youtube.com/watch?v=abcdefghi_1',
      'https://music.youtube.com/watch?v=abcdefghi_1', 'https://youtube.com/shorts/abcdefghi_1', 'https://www.youtube.com/live/abcdefghi_1']) expect(idDoVideo(url)).toBe('abcdefghi_1');
  });

  it('recusa o que não é um vídeo', () => {
    for (const url of ['https://www.youtube.com/playlist?list=PL1', 'https://www.youtube.com/@canal', 'https://www.youtube.com/watch?v=a,b', 'https://exemplo.com/watch?v=abcdefghi_1',
      'https://naoyoutube.com/watch?v=abcdefghi_1', 'nada', 'https://youtu.be/']) expect(idDoVideo(url)).toBeNull();
  });

  it('segue a ordem, um vídeo por música, e pula quem não tem', () => {
    const r = ouvirTudo([item(['youtube_music', 'https://music.youtube.com/watch?v=musicmusic1'], ['youtube', 'https://youtu.be/aaaaaaaaaaa']), { versao: null },
      item(['spotify', 'https://open.spotify.com/track/1']), item(['youtube_music', 'https://music.youtube.com/watch?v=bbbbbbbbbbb'])]);
    expect(r).toEqual({ url: 'https://www.youtube.com/watch_videos?video_ids=aaaaaaaaaaa,bbbbbbbbbbb', quantas: 2 });
    expect(ouvirTudo([item(['youtube', 'https://youtu.be/aaaaaaaaaaa'])])).toBeNull();
  });
});
