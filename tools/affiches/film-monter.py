"""Assemble les images de film.py en bande-annonce : <jeu>/trailer.mp4 (960 × 540 ou 800 × 450, muette, H.264, moins de 1 Mo).
blender -b --factory-startup -P tools/affiches/film-monter.py -- <dossier> <jeu>…     (l'encodeur de Blender suffit, pas besoin de ffmpeg)
Trois plans sans texte, qui se suivent en coupe franche : la reprise de la boucle est une coupe comme les autres."""
import bpy, os, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); a = [x for x in sys.argv[sys.argv.index('--') + 1:] if x != 'essai']; dos = a.pop(0)
for jeu in a:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; d = os.path.join(dos, jeu); F = sorted(f for f in os.listdir(d) if f.endswith('.png')); n = len(F); ed = sc.sequence_editor_create(); L = ed.strips
    s = L.new_image('i', os.path.join(d, F[0]), 1, 1); [s.elements.append(f) for f in F[1:]]; s.frame_final_duration = n
    sc.frame_start = 1; sc.frame_end = n; r = sc.render; r.fps = max(1, round(n / 6)); r.resolution_x, r.resolution_y = s.elements[0].orig_width or 960, s.elements[0].orig_height or 540;   # 6 secondes, à la taille des images
    r.resolution_percentage = 100; sc.view_settings.view_transform = 'Standard'; sc.sequencer_colorspace_settings.name = 'sRGB'
    if hasattr(r.image_settings, 'media_type'): r.image_settings.media_type = 'VIDEO'
    r.image_settings.file_format = 'FFMPEG'; f = r.ffmpeg; f.format = 'MPEG4'; f.codec = 'H264'; f.audio_codec = 'NONE'; f.constant_rate_factor = 'NONE'; f.video_bitrate = 1250; f.maxrate = 2200; f.minrate = 0; f.buffersize = 2500; f.gopsize = 48; f.ffmpeg_preset = 'BEST'
    out = os.path.join(ROOT, jeu, 'trailer.mp4') if 'essai' not in sys.argv else os.path.join(dos, jeu + '.mp4'); r.use_file_extension = False; r.filepath = out; bpy.ops.render.render(animation=True); print('##', jeu, n, 'images', os.path.getsize(out) // 1024, 'Ko', flush=True)
