// Les gens du casino : croupiers, barman, danseuses et clients (avatars Microsoft Rocketbox allégés par tools/casino-personnages.py).
// Une personne = 20 os, une texture, une version de près et une de loin. L'animation ne tourne que pour ceux qu'on voit,
// au ralenti à mi-distance, et s'arrête au fond de la salle : les petites cartes graphiques suivent.
import * as THREE from '../../shared/vendor/three/three.module.min.js';
import { dance, dress, stageLit, SEQUIN } from './danse.js';
import { prepare, restore, live } from './vie.js';
import { coiffe } from './tetes.js';
import { clone } from '../../shared/vendor/three/SkeletonUtils.js';

const DIR = 'models/gens/', NEAR = [7, 5.5, 3.5, 2.5], HALF = 13, STILL = 24, LIFE = 14, SHOW = [4, 3, 2, 1]; // LIFE : regard et respiration, au-delà ça ne se voit plus
const PACE = { m: 1.012, f: 1.214, d: 1.214 }; // vitesse de la marche filmée, m/s

// quality : 0 haute (textures fines et relief), 1 moyenne (textures simples et relief), 2 et 3 basse (ni l'un ni l'autre)
// matières des tenues cousues du défilé, ajoutées au nuanceur de `skin`
const PAILLETTES = `if ( vMapUv.x > 0.755 && satin > 0.5 && shoe < 0.5 && band < 0.5 ) { // paillettes cousues en quinconce : de petits disques, chacun un peu penché ; de loin ils se fondent
  vec2 sp = vec2( atan( vPose.x, vPose.z ) * 0.14, vPose.y ) * vec2( 200.0, 235.0 ); vec2 sw = fwidth( sp ); float clear = 1.0 - smoothstep( 0.3, 0.9, max( sw.x, sw.y ) );
  sp.x += 0.5 * mod( floor( sp.y ), 2.0 ); vec2 cell = floor( sp ), at = fract( sp ) - 0.5; float h1 = peauH( cell ), h2 = peauH( cell + 31.7 ), disc = 1.0 - smoothstep( 0.4, 0.54, length( at ) );
  vec3 upV = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), acr = normalize( cross( upV, normal ) );
  normal = normalize( normal + clear * ( acr * ( h1 - 0.5 + at.x * 0.5 ) + upV * ( h2 - 0.42 + at.y * 0.5 ) ) * 1.1 ); diffuseColor.rgb *= mix( 0.78, 0.92 * ( 0.42 + 0.58 * disc ) * ( 0.66 + 0.62 * h1 ), clear ); sewnGloss = clear;
}`;
// dentelle brodée sur une doublure pleine : fleurs et feuillage en fil clair, un peu en relief, sur un tissu plus sombre de la même couleur
const DENTELLE = `if ( vMapUv.x > 0.755 && satin > 0.5 && shoe < 0.5 && band < 0.5 ) {
  vec2 lp = vec2( atan( vPose.x, vPose.z ) * 0.14, vPose.y ) * 34.0; vec2 lw = fwidth( lp ); float clear = 1.0 - smoothstep( 0.05, 0.3, max( lw.x, lw.y ) ); lp.x += 0.5 * mod( floor( lp.y ), 2.0 );
  vec2 q = fract( lp ) - 0.5; float turn = peauH( floor( lp ) ) * 6.283, r = length( q ), a = atan( q.y, q.x ) + turn, petal = 0.25 + 0.13 * cos( a * 5.0 );
  float fil = smoothstep( 0.05, 0.02, abs( r - petal ) ) + smoothstep( 0.075, 0.05, r ) + 0.7 * smoothstep( petal, petal - 0.03, r ) * step( 0.0, sin( a * 40.0 ) );
  vec2 g2 = abs( fract( lp * 7.0 + lp.yx * vec2( 7.0, -7.0 ) ) - 0.5 ); fil = clamp( max( fil, 0.45 * smoothstep( 0.4, 0.47, max( g2.x, g2.y ) ) * step( petal, r ) ), 0.0, 1.0 );
  vec3 thread = diffuseColor.rgb * 1.35 + trimCol * 0.1; diffuseColor.rgb = mix( diffuseColor.rgb * 0.85, mix( diffuseColor.rgb * 0.45, thread, fil ), clear ); sewnGloss = 0.6 * fil * clear;
}`;
export function createGens(scene, loadModel, aniso = 4, quality = 0) {
  const files = { m: loadModel(DIR + 'hommes.glb'), f: loadModel(DIR + 'femmes.glb') }; // d : modèle du défilé fait avec MakeHuman (tools/casino-modele-scene.py), un fichier par modèle, chargé seulement s'il sert ; mêmes os, donc mêmes animations que femmes.glb
  const mats = new Map(), people = [], loader = new THREE.TextureLoader();
  let frame = 0;
  const images = new Map();
  function image(name, color) {
    if (!images.has(name)) { const t = loader.load(`${DIR}${name}.webp`); if (color) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; images.set(name, t); }
    return images.get(name);
  }
  // images fines (<code>_hd) : elles arrivent après l'entrée dans la salle, une par une (refine) ; d'ici là, l'image normale
  const fine = new Set(); let wanted = false, busy = false;
  const face = (code) => code + (!quality && fine.has(code) ? '_hd' : '');
  async function refine() {
    wanted = true; if (busy) return; busy = true;
    for (const m of [...mats.values()]) {
      const code = m.userData.code, name = code + '_hd'; if (quality || fine.has(code)) continue;
      const t = await loader.loadAsync(`${DIR}${name}.webp`).catch(() => null); if (!t) continue;
      if (quality || images.has(name)) { t.dispose(); continue; }
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = aniso; images.set(name, t); fine.add(code);
      for (const o of mats.values()) if (o.userData.code === code) o.map = t;
      const old = images.get(code); if (old) { old.dispose(); images.delete(code); }
      await new Promise((ok) => setTimeout(ok, 120)); // une image envoyée à la carte graphique à la fois : pas d'à-coup
    }
    busy = false;
  }
  function cover(m) { // les images de cette personne, selon la qualité
    const code = m.userData.code; m.map = image(face(code), true); m.normalMap = quality < 2 ? image(code + '_relief') : null; m.defines = quality ? {} : { FINE: '' }; m.defines.STANDARD = ''; m.needsUpdate = true;
  }
  function setQuality(q) {
    if (q === quality) return; quality = q; const old = new Set(images.keys());
    for (const m of mats.values()) { cover(m); old.delete(face(m.userData.code)); if (m.normalMap) old.delete(m.userData.code + '_relief'); }
    if (quality) fine.clear();
    for (const n of old) { images.get(n).dispose(); images.delete(n); } // la mémoire de la carte graphique est rendue
    if (wanted) refine();
  }
  // relief : pente de la surface en rouge et vert, matité en bleu (peau, tissu, cheveux, œil) ; worn : tenue du défilé, qui dit elle-même
  // où est la peau (isSkin). FINE (qualité haute) : pores, rougeurs et brillance irrégulière de la peau, dès qu'on est assez près pour les voir
  const surface = (sh, worn) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
float peauH( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * 0.1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float peauN( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( peauH( i ), peauH( i + vec2( 1.0, 0.0 ) ), f.x ), mix( peauH( i + vec2( 0.0, 1.0 ) ), peauH( i + 1.0 ), f.x ), f.y ); }
float peauG( vec2 p ) { return peauN( p ) * 0.6 + peauN( p * 2.03 + 7.1 ) * 0.4; }`).replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef USE_NORMALMAP
vec3 relief = texture2D( normalMap, vNormalMapUv ).xyz;
roughnessFactor = relief.b;
#endif`).replace('#include <opaque_fragment>', `#ifdef USE_NORMALMAP
{ // la lumière traverse un peu la peau : ombres plus chaudes, bords plus doux
  float rasant = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.0 );
  float clair = dot( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse, vec3( 0.3333 ) ) / max( 0.02, dot( diffuseColor.rgb, vec3( 0.3333 ) ) );
  outgoingLight *= mix( vec3( 1.0 ), mix( vec3( 1.1, 0.95, 0.9 ), vec3( 1.0 ), smoothstep( 0.15, 0.9, clair ) ), flesh );
  outgoingLight += diffuseColor.rgb * vec3( 0.17, 0.09, 0.06 ) * flesh * ( 0.45 + 0.55 * rasant );
}
#endif
#include <opaque_fragment>`).replace('#include <normal_fragment_maps>', `#ifdef USE_NORMALMAP
float flesh = smoothstep( 0.42, 0.47, relief.b ) * ( 1.0 - smoothstep( 0.5, 0.6, relief.b ) )${worn ? ' * isSkin' : ''};
{
  vec2 slope = ( relief.xy * 2.0 - 1.0 ) * normalScale;
  ${worn ? 'slope *= 1.0 - nu;' : ''}
  #ifdef FINE
  bool corps = vMapUv.x < 0.406; vec2 grain = vMapUv * ( corps ? vec2( 2300.0, 920.0 ) : vec2( 1250.0, 520.0 ) ), pas = fwidth( vMapUv ) * ( corps ? vec2( 2300.0, 920.0 ) : vec2( 1250.0, 520.0 ) );
  if ( flesh > 0.02 ) {
    vec2 zone = grain * 0.02; float rouge = peauG( zone ), tache = peauG( zone * 4.3 + 3.0 );
    diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 1.0 + 0.1 * ( rouge - 0.5 ), 1.0 - 0.2 * ( rouge - 0.5 ), 1.0 - 0.22 * ( rouge - 0.5 ) ) * ( 1.0 + 0.13 * ( tache - 0.5 ) ), flesh );
    roughnessFactor += flesh * ( 0.05 + 0.16 * ( tache - 0.5 ) );
    float pres = flesh * ( 1.0 - smoothstep( 0.35, 0.95, max( pas.x, pas.y ) ) );
    if ( pres > 0.01 ) {
      float h = peauG( grain ), hx = peauG( grain + vec2( 0.4, 0.0 ) ), hy = peauG( grain + vec2( 0.0, 0.4 ) );
      slope += vec2( h - hx, h - hy ) * 0.55 * pres; roughnessFactor += ( 0.5 - h ) * 0.22 * pres; diffuseColor.rgb *= 1.0 - 0.1 * pres * smoothstep( 0.5, 0.2, h );
    }
  }
  #endif
  normal = normalize( tbn * vec3( slope, sqrt( max( 0.05, 1.0 - dot( slope, slope ) ) ) ) );
}
#endif`);
  };
  // suit : couleur donnée aux tissus sombres du corps (r, g, b multiplicateurs) ;
  // lit : sur la scène du cabaret, sous les projecteurs
  // gown : couleur d'une tenue du défilé, donnée aux tissus sombres
  function skin(code, suit, lit, gown, look = {}, bones = null) {
    if (code[0] === 'd') { // vraie peau et vrais vêtements : tissu teint, décolleté plongeant, dos nu, épaules nues, bas voile à porte-jarretelles, lanières, lingerie luxe
      const id = code + gown + (look.glove || '') + (look.stocking ? 'S' : '') + (look.straps ? 'X' : '') + (look.boot || '') + (look.tone || '') + (look.hair || '') + (look.lace ? 'C' : '') + (look.lingerie ? 'U' : '') + (look.sewn || '') + (look.matter || '');
      if (!mats.has(id)) {
        const m = new THREE.MeshStandardMaterial({ alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.6 });
        const dye = (sh) => {
          sh.uniforms.gown = { value: new THREE.Color(gown) }; sh.uniforms.glove = { value: new THREE.Color(look.glove || gown) }; sh.uniforms.bootCol = { value: new THREE.Color(look.boot || gown) }; sh.uniforms.skinTone = { value: new THREE.Vector3(...(look.tone || [1, 1, 1])) }; sh.uniforms.hairTint = { value: new THREE.Vector3(...(look.hair || [1, 1, 1])).multiplyScalar(code === 'd02' || code === 'd04' ? 1.55 : 1) }; sh.uniforms.trimCol = { value: new THREE.Color(look.sewn || '#ffffff') };
          sh.uniforms.extra = { value: new THREE.Vector4(look.glove ? 1 : 0, look.stocking ? 1 : 0, look.straps ? 1 : 0, look.shine ? 1 : 0) };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPose, vFace;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPose = position; vFace = normal;');
          const dSkin = code === 'd02' ? 'vec3(0.55, 0.305, 0.205)' : 'vec3(0.41, 0.205, 0.125)';
          const dSleeves = code === 'd01' ? 'float sleeveCut = smoothstep(0.148, 0.165, side) * step(1.16, vPose.y);' : 'float sleeveCut = 0.0;';
          const dHipCut = code === 'd01'
            ? 'float hipCut = (1.0 - smoothstep(0.745, 0.775, vPose.y - side * 0.32)) * step(0.65, vPose.y) * step(vPose.y, 0.85);'
            : 'float hipCut = (1.0 - smoothstep(0.775, 0.805, vPose.y - side * 0.28)) * step(0.70, vPose.y) * step(vPose.y, 0.86);';
          const clothCutCode = look.sewn ? `
  // tenue cousue : rien n'est peint, seulement des bandes de satin aux ourlets et à la ceinture, avec leur surpiqûre
  float hz = 0.6 + 0.95 * ( ( 1.0 - vMapUv.y ) - 0.02 ) / 0.58, isTop = step( 1.09, hz ), foot = isTop > 0.5 ? 1.185 : ${code === 'd04' ? '0.745' : '0.69'};
  float e1 = hz - foot - ( isTop > 0.5 ? 0.024 : 0.014 ), e2 = isTop > 0.5 ? -1.0 : hz - 0.95;
  band = clamp( 1.0 - step( 0.0, e1 ) + step( 0.0, e2 ), 0.0, 1.0 );
  float near = min( abs( e1 ), abs( e2 ) );
  diffuseColor.rgb *= 1.0 - 0.45 * ( 1.0 - smoothstep( 0.0006, 0.0018, near ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.12, band );
` : look.lingerie ? `
  // ensemble lingerie de luxe : soutien-gorge triangle/balconnet à fines bretelles, grand dos nu à bande fine, culotte très échancrée
  float isTop = step( 1.12, vPose.y );
  float thinStrap = step( 1.24, vPose.y ) * ( 1.0 - smoothstep( 0.006, 0.011, abs( side - 0.086 ) ) );
  // devant du soutien-gorge : deux bonnets couvrants + fine bande sous-poitrine + décolleté plongeant + épaules nues
  float cup = step( 0.0, vPose.z ) * ( 1.0 - smoothstep( 0.055, 0.068, length( vec2( ( side - 0.068 ) * 0.92, ( vPose.y - 1.285 ) * 1.05 ) ) ) );
  float underBand = smoothstep( 1.205, 1.216, vPose.y ) * ( 1.0 - smoothstep( 1.238, 1.25, vPose.y ) );
  float braKeep = clamp( cup + underBand + thinStrap, 0.0, 1.0 );
  float topCut = isTop * ( 1.0 - braKeep );
  // culotte haute-couture très échancrée sur les hanches et les cuisses (couvrante au centre devant & derrière)
  float isBot = step( 0.62, vPose.y ) * ( 1.0 - step( 1.05, vPose.y ) );
  float legLine = ( vPose.z > 0.0 ? 0.815 : 0.805 ) + side * 0.72;
  float briefKeep = smoothstep( legLine - 0.014, legLine + 0.014, vPose.y ) * ( 1.0 - smoothstep( 0.962, 0.978, vPose.y ) );
  float hipStrap = smoothstep( 0.928, 0.938, vPose.y ) * ( 1.0 - smoothstep( 0.952, 0.962, vPose.y ) );
  float botCut = isBot * ( 1.0 - clamp( briefKeep + hipStrap, 0.0, 1.0 ) );
  float cut = clamp( topCut + botCut, 0.0, 1.0 );
  if ( cut > 0.01 ) {
    float rim = ( cut > 0.06 && cut < 0.72 ) ? 1.0 : 0.0;
    vec3 sk = ${dSkin} * skinTone * ( 0.88 + 0.16 * ( 1.0 - side * 1.8 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, rim > 0.5 ? gown * 1.3 + vec3( 0.22, 0.16, 0.09 ) : sk, cut );
    satin *= ( 1.0 - cut * ( 1.0 - rim ) );
    nu = cut * ( 1.0 - rim );
    isSkin = max( isSkin, nu );
  } else {
    ${look.lace ? `float lp = smoothstep( 0.2, 0.8, sin( vPose.x * 320.0 + vPose.y * 320.0 ) * sin( vPose.x * 320.0 - vPose.y * 320.0 ) );
    vec3 sk = ${dSkin} * skinTone * 0.85;
    diffuseColor.rgb = mix( diffuseColor.rgb, mix( sk, gown * 1.15, 0.52 + 0.42 * lp ), 0.45 );` : ''}
  }` : `
  // décolleté plongeant en V devant, grand dos nu derrière, épaules dégagées et coupe échancrée sur les hanches
  float vFront = step( 0.015, vPose.z ) * step( 1.215, vPose.y ) * ( 1.0 - smoothstep( 0.012 + max( 0.0, vPose.y - 1.22 ) * 0.48, 0.022 + max( 0.0, vPose.y - 1.22 ) * 0.48, side ) );
  float vBack = step( vPose.z, -0.01 ) * smoothstep( 1.18, 1.205, vPose.y ) * ( 1.0 - smoothstep( 0.095, 0.115, side ) );
  float backStrap = step( vPose.z, -0.01 ) * step( 1.18, vPose.y ) * ( 1.0 - smoothstep( 0.005, 0.009, abs( side - ( vPose.y - 1.22 ) * 0.55 ) ) );
  ${dSleeves}
  ${dHipCut}
  float cut = clamp( vFront + vBack * ( 1.0 - backStrap ) + sleeveCut + hipCut, 0.0, 1.0 );
  if ( cut > 0.01 ) {
    float rim = ( cut > 0.08 && cut < 0.78 ) ? 1.0 : 0.0;
    vec3 sk = ${dSkin} * skinTone * ( 0.88 + 0.18 * ( 1.0 - side * 1.8 ) );
    ${look.lace ? `float lp = smoothstep( 0.25, 0.75, sin( vPose.x * 260.0 + vPose.y * 260.0 ) * sin( vPose.x * 260.0 - vPose.y * 260.0 ) );
    sk = mix( sk, gown * 0.42, ( 0.22 + 0.32 * lp ) * ( 1.0 - hipCut ) * ( 1.0 - sleeveCut ) );` : ''}
    diffuseColor.rgb = mix( diffuseColor.rgb, rim > 0.5 ? gown * 1.25 + vec3( 0.18, 0.13, 0.07 ) : sk, cut );
    satin *= ( 1.0 - cut * ( 1.0 - rim ) );
    nu = cut * ( 1.0 - rim );
    isSkin = max( isSkin, nu );
  }`;
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vPose, vFace; uniform vec3 gown, glove, bootCol, skinTone, hairTint, trimCol; uniform vec4 extra;\n${SEQUIN}`).replace('#include <map_fragment>', `#include <map_fragment>
float isSkin = step( vMapUv.x, 0.5 ), nu = 0.0, satin = step( 0.755, vMapUv.x ) * step( 0.27, vMapUv.y ), shoe = step( 0.755, vMapUv.x ) * step( 0.27, vMapUv.y ) * ( 1.0 - step( 0.39, vMapUv.y ) );
float side = abs( vPose.x );
float galon = shoe * step( 0.875, vMapUv.x ), band = 0.0;
diffuseColor.rgb = mix( diffuseColor.rgb, mix( gown, mix( bootCol, trimCol, galon ), shoe ) * diffuseColor.rgb * 1.08, satin );
float hairHere = step( 0.5, vMapUv.x ) * step( vMapUv.x, 0.755 ), brin = 0.5;
if ( hairHere > 0.5 ) { // mèches : chacune un peu plus claire ou plus foncée, plus sombre près de la tête
  float an = atan( vPose.x, vPose.z + 0.02 ); brin = peauN( vec2( an * 58.0, vPose.y * 5.0 ) ) * 0.6 + peauN( vec2( an * 150.0, vPose.y * 9.0 ) ) * 0.4;
  diffuseColor.rgb *= hairTint * ( 0.72 + 0.56 * brin ) * mix( vec3( 1.0 ), vec3( 1.1, 1.0, 0.88 ), smoothstep( 0.55, 0.8, brin ) );
}
if ( satin > 0.5 && shoe < 0.5 ) {${clothCutCode}
}
if ( isSkin > 0.5 && nu < 0.5 ) {
  float hand = extra.x * step( 0.24, side ) * step( -0.05, dot( vec3( side, vPose.yz ) - vec3( 0.359, 1.21, -0.063 ), vec3( 0.74, -0.672, -0.008 ) ) );
  float thigh = step( side, 0.26 );
  // bas voile semi-transparents + bande jarretière + fines brides verticales jusqu'aux hanches
  float sockZone = extra.y * thigh * smoothstep( 0.625, 0.605, vPose.y );
  float garterBand = extra.y * thigh * smoothstep( 0.595, 0.606, vPose.y ) * ( 1.0 - smoothstep( 0.618, 0.63, vPose.y ) );
  float garterStrap = extra.y * thigh * step( 0.62, vPose.y ) * step( vPose.y, ${look.lingerie ? '0.93' : '0.84'} ) * ( 1.0 - smoothstep( 0.005, 0.009, abs( side - 0.105 ) ) );
  float mesh = 0.84 + 0.16 * sin( vPose.x * 460.0 ) * sin( vPose.y * 460.0 );
  float lace = extra.z * step( side, 0.19 ) * step( 0.96, vPose.y ) * step( vPose.y, 1.21 ) * ( 1.0 - step( 0.007, abs( side - abs( vPose.y - 1.08 ) * 1.15 ) * 0.66 ) );
  vec3 baseCol = diffuseColor.rgb * skinTone;
  vec3 col = mix( baseCol, baseCol * 0.30 * mesh, sockZone * 0.72 );
  float trim = max( garterBand, max( garterStrap, lace ) );
  col = mix( col, gown * 0.95 + vec3( 0.08, 0.06, 0.04 ), trim );
  col = mix( col, glove, hand );
  diffuseColor.rgb = col;
  satin = max( satin, max( trim, hand ) );
  isSkin *= ( 1.0 - max( hand, trim ) ) * ( 1.0 - sockZone * 0.4 );
}`).replace('#include <opaque_fragment>', `outgoingLight += ${look.sewn ? '0.8 * ( 1.0 - band ) * ' : ''}${look.matter ? '0.35 * ' : ''}( gown * 3.0 + mix( 0.05, 0.02, extra.w ) ) * satin * ( 1.0 - shoe ) * paillette( vec2( abs( vFace.x ) > abs( vFace.z ) ? vPose.z + 3.0 : vPose.x, vPose.y ) * 230.0, normalize( vViewPosition ) );\n#include <opaque_fragment>`);
          // reflet soyeux : une bande qui suit la courbe de la tête et se casse d'une mèche à l'autre
          sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `if ( hairHere > 0.5 ) {
  vec3 hn = normalize( vec3( vPose.x, ( vPose.y - 1.6 ) * 0.9, vPose.z + 0.02 ) ), hv = inverseTransformDirection( normalize( vViewPosition ), viewMatrix );
  float up = hn.y + ( brin - 0.5 ) * 0.34, b1 = exp( -pow( ( up - 0.42 ) / 0.13, 2.0 ) ), b2 = exp( -pow( ( up + 0.25 ) / 0.22, 2.0 ) );
  outgoingLight += diffuseColor.rgb * sPow * ( b1 * 0.75 + b2 * 0.28 ) * ( 0.35 + 0.65 * brin ) * ( 0.6 + 0.4 * clamp( hv.y + 0.6, 0.0, 1.0 ) );
}
#include <opaque_fragment>`);
          if (look.sewn) sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = max( metalnessFactor, galon * 0.35 );').replace('#include <emissivemap_fragment>', `${look.matter ? DENTELLE : PAILLETTES}
#include <emissivemap_fragment>`).replace('float isSkin = step', 'float sewnGloss = 0.0, isSkin = step');
          surface(sh, true); // boucles : de petits plans éclairés comme une seule masse ronde, sans reflet gris sur chacun
          sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `if ( vMapUv.x > 0.5 && vMapUv.x < 0.755 ) { normal = normalize( normal * 0.25 + normalize( vViewPosition ) ); roughnessFactor = 0.8; }\nif ( satin > 0.5 ) roughnessFactor = mix( roughnessFactor, shoe > 0.5 ? 0.2 : 0.36, extra.w );\nif ( isSkin > 0.5 ) roughnessFactor = min( roughnessFactor, 0.44 );\n${look.sewn ? 'if ( satin > 0.5 && shoe < 0.5 ) roughnessFactor = mix( 0.62, 0.34, sewnGloss );' : ''}\n#include <emissivemap_fragment>`);
          sh.fragmentShader = sh.fragmentShader.replace('bool corps = vMapUv.x < 0.406;', 'bool corps = true;').replace('vec2 zone = grain * 0.02;', 'vec2 zone = grain * 0.075;');
        };
        dye.key = 'modele' + code + (look.lace ? 'C' : '') + (look.lingerie ? 'U' : '') + (look.sewn ? 'R' + (look.matter || '') : ''); m.userData.gown = gown; stageLit(m, 0.28, 0.22, dye); m.userData.code = code; cover(m); mats.set(id, m);
      }
      return mats.get(id);
    }
    const key = code + (suit || '') + (lit ? 'scene' : '') + (gown || '') + (look.glove || '') + (look.shine || '') + (look.light ? 'L' : '') + (look.bare ? 'B' : '') + (look.stocking ? 'S' : '') + (look.lace ? 'C' : '') + (look.straps ? 'X' : '') + (look.boot || '') + (look.tone || '') + (look.hair || '');
    if (!mats.has(key)) {
      const m = new THREE.MeshStandardMaterial({ alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.78 });
      // sur scène, le haut est pailleté : bordeaux et or, sans toucher à la peau (plus claire que les tissus)
      const tint = gown ? ((sh) => {
        sh.uniforms.gown = { value: new THREE.Color(gown) };
        if (look.boot) sh.uniforms.bootCol = { value: new THREE.Color(look.boot) };
        if (look.tone) sh.uniforms.skinTone = { value: new THREE.Vector3(...look.tone) };
        if (look.hair) sh.uniforms.hairTint = { value: new THREE.Vector3(...look.hair) };
        if (look.glove) { // gants longs : tout ce que portent les os de la main et de l'avant-bras
          const n = (s) => bones.findIndex((b) => b.name === s).toFixed(1); sh.uniforms.glove = { value: new THREE.Color(look.glove) };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vGlove;').replace('#include <begin_vertex>', `#include <begin_vertex>
vGlove = 0.0; for ( int i = 0; i < 4; i ++ ) { float b = skinIndex[ i ]; if ( abs( b - ${n('L_Hand')} ) < 0.5 || abs( b - ${n('R_Hand')} ) < 0.5 || abs( b - ${n('L_Forearm')} ) < 0.5 || abs( b - ${n('R_Forearm')} ) < 0.5 ) vGlove += skinWeight[ i ]; }`);
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlove; uniform vec3 glove;')
            .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif ( vGlove > 0.5 ) { diffuseColor.rgb = glove; roughnessFactor = 0.42; isSkin = 0.0; }');
        }
        if (look.shine) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix( roughnessFactor, 0.5, nu );
roughnessFactor = mix( roughnessFactor, ${look.bare ? '0.36' : '0.52'}, satin );
${look.bare ? 'if (vMapUv.x < 0.406 && (vMapUv.x < 0.135 || vMapUv.x > 0.272) && vMapUv.y > 0.83) roughnessFactor = 0.18;' : ''}`)
          .replace('#include <opaque_fragment>', `${look.bare ? `{
  if ( nu > 0.15 ) {
    vec3 wns = inverseTransformDirection( normal, viewMatrix );
    float ndl = dot( wns, sDir );
    float wrap = smoothstep( -0.38, 0.52, ndl ) * ( 1.0 - smoothstep( 0.15, 0.85, ndl ) );
    float rimS = pow( 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), 2.6 );
    outgoingLight += diffuseColor.rgb * nu * sPow * ( vec3( 0.45, 0.16, 0.09 ) * wrap * 0.46 + vec3( 1.0, 0.84, 0.7 ) * rimS * 0.18 );
  }
}` : ''}${look.shine < 2 ? '' : `outgoingLight += ( gown * 3.0 + 0.05 ) * satin * paillette( vMapUv * vec2( 1700.0, 680.0 ), normalize( vViewPosition ) );`}
#include <opaque_fragment>`).replace('#include <common>', `#include <common>\n${SEQUIN}`);
        // peau lisse et sculptée sur le ventre et le dos nus (sans reprendre les motifs du tissu sous-jacent)
        const baseSk = code === 'f010' ? 'vec3(0.50, 0.255, 0.168)' : 'vec3(0.45, 0.225, 0.138)';
        const bareCode = look.bare ? `
  bool torso = vMapUv.x > 0.128 && vMapUv.x < 0.278;
  float belly = torso ? smoothstep(0.58, 0.602, vMapUv.y) * (1.0 - smoothstep(0.752, 0.774, vMapUv.y)) : 0.0;
  float openBack = torso ? smoothstep(0.05, 0.078, vMapUv.y) * (1.0 - smoothstep(0.225, 0.252, vMapUv.y)) * (1.0 - smoothstep(0.052, 0.068, abs(vMapUv.x - 0.203))) : 0.0;
  float bare = clamp(belly + openBack, 0.0, 1.0);
  if (bare > 0.01) {
    float cx = (vMapUv.x - 0.203) / 0.075;
    float sculpt = (1.0 - 0.16 * cx * cx) * (1.0 - 0.055 * exp(-cx * cx * 24.0)) * (0.94 + 0.06 * sin(vMapUv.y * 18.0));
    vec3 sk = ${baseSk} * sculpt;
    float rim = (torso && (abs(vMapUv.y - 0.592) < 0.0075 || abs(vMapUv.y - 0.763) < 0.0075)) ? 1.0 : 0.0;
    ${look.lace ? `float lpat = smoothstep(0.25, 0.75, sin(vMapUv.x * 460.0 + vMapUv.y * 460.0) * sin(vMapUv.x * 460.0 - vMapUv.y * 460.0));
    sk = mix(sk, gown * 0.55, 0.32 + 0.34 * lpat);` : ''}
    ${look.straps ? `float d1 = abs((vMapUv.x - 0.203) * 1.65 - (vMapUv.y - 0.675));
    float d2 = abs((vMapUv.x - 0.203) * 1.65 + (vMapUv.y - 0.675));
    float strap = belly * (1.0 - smoothstep(0.008, 0.014, min(d1, d2)));
    rim = max(rim, strap);` : ''}
    diffuseColor.rgb = mix(diffuseColor.rgb, rim > 0.5 ? gown * 1.35 + vec3(0.24, 0.17, 0.08) : sk, bare);
    satin = mix(satin, rim > 0.5 ? 1.0 : ${look.lace ? '0.28' : '0.0'}, bare);
    nu = bare * (1.0 - rim); isSkin = max(isSkin, bare * (1.0 - rim) * ${look.lace ? '0.6' : '1.0'});
  }` : '';
        const bootCode = look.boot ? `
  if ((vMapUv.x < 0.135 || vMapUv.x > 0.272) && vMapUv.y > 0.83) {
    diffuseColor.rgb = bootCol * (0.55 + 0.7 * top);
    satin = 0.5; isSkin = 0.0;
  }` : '';
        const stockCode = look.stocking ? `
  if ((vMapUv.x < 0.132 || vMapUv.x > 0.274) && vMapUv.y > 0.71 && vMapUv.y < 0.85) {
    float garter = smoothstep(0.71, 0.725, vMapUv.y) * (1.0 - smoothstep(0.732, 0.745, vMapUv.y));
    float sheer = smoothstep(0.72, 0.74, vMapUv.y);
    float mesh = 0.84 + 0.16 * sin(vMapUv.x * 540.0) * sin(vMapUv.y * 540.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.34 * mesh, sheer * 0.66);
    diffuseColor.rgb = mix(diffuseColor.rgb, gown * 0.85 + vec3(0.05), garter * 0.9);
    satin = max(satin, garter); isSkin *= (1.0 - garter);
  }` : '';
        const toneCode = look.tone ? `if (isSkin > 0.05) diffuseColor.rgb *= mix(vec3(1.0), skinTone, isSkin);` : '';
        const hairCode = look.hair ? `if (vMapUv.x > 0.812 || (vMapUv.x >= 0.406 && !(abs(vMapUv.x - 0.609) < 0.105 && vMapUv.y > 0.15 && vMapUv.y < 0.75) && isSkin < 0.2)) diffuseColor.rgb *= hairTint;` : '';
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform vec3 gown;${look.boot ? '\nuniform vec3 bootCol;' : ''}${look.tone ? '\nuniform vec3 skinTone;' : ''}${look.hair ? '\nuniform vec3 hairTint;' : ''}`).replace('#include <map_fragment>', `#include <map_fragment>
float satin = 0.0, isSkin = 0.0, nu = 0.0;
{
  float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
  float warm = (diffuseColor.r - diffuseColor.b) / max(top, 0.001);
  if (vMapUv.x < 0.406) {
    ${look.light
      ? 'satin = 1.0 - smoothstep(0.26, 0.44, warm); isSkin = 1.0 - satin; diffuseColor.rgb = mix(diffuseColor.rgb, gown * (0.48 + 0.95 * top), satin);'
      : 'satin = 1.0 - smoothstep(0.22, 0.32, top); isSkin = smoothstep(0.25, 0.42, warm) * (1.0 - satin); diffuseColor.rgb = mix(diffuseColor.rgb, gown * (0.62 + 2.2 * top), satin);'}
    ${bareCode}${bootCode}${stockCode}
  } else if (vMapUv.x <= 0.812) {
    isSkin = smoothstep(0.24, 0.42, warm) * smoothstep(0.14, 0.28, top);
  }
  ${toneCode}
  ${hairCode}
  diffuseColor.rgb *= mix( 0.74, 0.6, satin ); // la salle est très éclairée autour du podium : sans ça, peau et couleurs sont délavées
}`);
      }) : lit ? ((sh) => {
        sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
float sequin = 0.0;
if (vMapUv.x < 0.406) {
  float top = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), cloth = 1.0 - smoothstep(0.2, 0.3, top);
  vec2 cell = floor(vMapUv * vec2(420.0, 420.0)); float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.012, 0.03) * (0.55 + 3.0 * top) * (0.7 + 0.6 * h), cloth);
  sequin = cloth * smoothstep(0.93, 1.0, sin(h * 40.0 + dot(normalize(vViewPosition), vec3(37.0, 53.0, 11.0)) * 3.0));
}`).replace('#include <opaque_fragment>', 'outgoingLight += vec3(1.0, 0.72, 0.36) * sequin * 0.8;\n#include <opaque_fragment>');
      }) : suit && ((sh) => {
        sh.uniforms.suit = { value: new THREE.Vector3(...suit) };
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 suit;')
          .replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.x < 0.406) diffuseColor.rgb *= mix(suit, vec3(1.0), smoothstep(0.03, 0.12, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))));');
      });
      const dye = (sh) => { if (tint) tint(sh); surface(sh, !!gown); };
      dye.key = !tint ? 'gens' : gown ? 'robe' + (look.glove ? 'gants' : '') + (look.shine || 0) + (look.light ? 'L' : '') + (look.bare ? 'B' : '') + (look.stocking ? 'S' : '') + (look.lace ? 'C' : '') + (look.straps ? 'X' : '') + (look.boot ? 'Bt' : '') + (look.tone ? 'T' : '') + (look.hair ? 'H' : '') : lit ? 'paillettes' : 'costume';
      if (lit || gown) stageLit(m, gown ? 0.24 : 0.8, gown ? 0.2 : 0.35, dye); else { m.onBeforeCompile = dye; m.customProgramCacheKey = () => dye.key; }
      m.userData.code = code; cover(m);
      mats.set(key, m);
    }
    return mats.get(key);
  }
  const blobGeo = new THREE.CircleGeometry(0.34, 20).rotateX(-Math.PI / 2);
  const blobMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })() });

  // p : { code, clips, x, y, z, ry, suit, path, at, body } ; dance, i3 : danseuse de la revue et sa place (danse.js)
  // solo : il a son propre fichier (un vrai joueur, tools/casino-joueurs.py) et partage les animations des autres ; <code>_coiffe : cheveux et lunettes (tetes.js)
  // id : son nom dans voix/textes.json ; greets : distance à laquelle il salue ; free : il se tourne vers celui qui lui parle
  async function add(p) {
    const kind = p.code[0], own = kind === 'd' || p.solo ? p.code : kind; if (!files[own]) files[own] = loadModel(DIR + p.code + '.glb');
    const src = await files[own], moves = kind === 'd' ? await files.f : p.solo ? await files[kind] : src; if (!src || !moves) return;
    const root = clone(src), kill = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (o.name.startsWith(p.code + '_coiffe')) { o.material = coiffe(o.material.name); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.45); return; }
      if (o.name !== p.code && o.name !== p.code + '_loin') { kill.push(o); return; }
      o.material = skin(p.code, p.suit, p.dance, p.gown, p.couture, o.skeleton && o.skeleton.bones);
      p[o.name === p.code ? 'near' : 'far'] = o;
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.45); // assis, debout, marche ou danse : la même
    });
    for (const o of kill) o.removeFromParent();
    p.near.visible = false;
    root.position.set(p.x || 0, p.y || 0, p.z || 0); root.rotation.y = p.ry || 0;
    if (Array.isArray(p.size)) root.scale.set(...p.size); else root.scale.setScalar(p.size || 1);
    p.root = root; p.mixer = new THREE.AnimationMixer(root); p.wait = 0; p.i = people.length;
    p.acts = p.clips.map((n) => p.mixer.clipAction(moves.animations.find((a) => a.name === n)));
    if (p.id && !p.path && p.clips.includes('attend')) { p.talkAct = p.mixer.clipAction(moves.animations.find((a) => a.name === 'parle')); p.talkAct.setEffectiveWeight(0); }
    p.k = 0; p.acts[0].play(); p.acts[0].time = (p.i * 2.3 + p.i * p.i * 0.37) % p.acts[0].getClip().duration; p.left = 8 + (p.i % 5) * 3;
    if (p.dance) { p.mixer.update(0); dress(p); dance(p, 0, 0); const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = 0.016; b.scale.setScalar(1.5); b.userData.glow = true; root.add(b); }
    if (p.path) { p.len = p.path.getLength(); p.d = p.at || 0; const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = 0.025; b.userData.glow = true; root.add(b); }
    else if (!p.dance) p.mixer.update(0);
    if (!p.dance) { prepare(p); if (!p.drive) for (const c of p.acts) c.timeScale = p.me.rate; } // chacun son rythme
    if (p.pace) p.acts[0].timeScale = p.pace;
    if (p.blob) { const b = new THREE.Mesh(blobGeo, blobMat); b.position.y = 0.012; b.scale.setScalar(1.4); b.userData.glow = true; root.add(b); }
    if (p.onReady) p.onReady(p);
    scene.add(root); people.push(p);
  }

  const a = new THREE.Vector3(), b = new THREE.Vector3();
  function walk(p, dt, P) {
    p.path.getPointAt((p.d / p.len) % 1, a); p.path.getPointAt(((p.d + 0.4) / p.len) % 1, b);
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1, fx = dx / n, fz = dz / n;
    // il s'arrête devant un joueur ou un autre promeneur, et repart quand la voie est libre
    const blocked = (x, z) => { const ox = x - p.root.position.x, oz = z - p.root.position.z; return Math.hypot(ox, oz) < 1.3 && ox * fx + oz * fz > 0.1; };
    const chat = p.eyes > performance.now();
    const stop = chat || blocked(P.x, P.z) || people.some((q) => q !== p && q.path && blocked(q.root.position.x, q.root.position.z));
    p.go = Math.max(0, Math.min(1, (p.go ?? 1) + (stop ? -dt : dt) * 3));
    p.d += PACE[p.code[0]] * p.me.rate * p.go * dt;
    const side = p.side + Math.sin(p.d * 0.23 + p.i) * 0.1; // personne ne marche sur un rail
    p.root.position.set(a.x + fz * side, 0, a.z - fx * side); // chacun sa file dans l'allée
    const to = chat ? Math.atan2(P.x - p.root.position.x, P.z - p.root.position.z) : Math.atan2(fx, fz), e = to - (p.yaw ?? Math.atan2(fx, fz)); p.yaw = (p.yaw ?? Math.atan2(fx, fz)) + (e - Math.round(e / 6.2832) * 6.2832) * Math.min(1, dt * 4); p.root.rotation.y = p.yaw;
    if (p.body) { p.body.cx = p.root.position.x; p.body.cz = p.root.position.z; }
    p.acts[0].setEffectiveWeight(p.go); p.acts[1].setEffectiveWeight(1 - p.go); if (!p.acts[1].isRunning()) p.acts[1].play();
  }
  const wrap = (r) => Math.atan2(Math.sin(r), Math.cos(r));
  // parler : le geste, et le corps tourné vers celui à qui l'on parle (facing : le voisin de conversation, eyes : le joueur)
  function chatter(p, t, now, P) {
    const talk = p.talk > now, r = p.root.position, to = p.facing || (p.eyes > now ? 'moi' : null);
    if (p.free) p.root.rotation.y += wrap((p.eyes > now ? Math.atan2(P.x - r.x, P.z - r.z) : p.ry || 0) - p.root.rotation.y) * Math.min(1, t * 4);
    if (to) { const g = p.gaze; g.who = to; g.left = 0.3; g.ox = 0; g.oy = talk ? Math.sin(now * 0.0071 + p.i) * 0.3 : 0; }
    if (!p.talkAct) return;
    p.tw = Math.max(0, Math.min(1, (p.tw || 0) + (talk ? t : -t) * 2.5));
    if (p.tw > 0 && !p.talkAct.isRunning()) p.talkAct.play();
    if (p.tw > 0 || p.wasTalking) for (const a of p.acts) if (a.isRunning()) a.setEffectiveWeight(a === p.acts[p.k] ? 1 - p.tw : 0);
    p.talkAct.setEffectiveWeight(p.tw); p.wasTalking = p.tw > 0;
    if (!p.tw && p.talkAct.isRunning()) p.talkAct.stop();
  }
  function step(dt, P, camera, beat = 0) {
    const now = performance.now();
    frame++;
    const cx = camera.position.x, cz = camera.position.z, e = camera.matrixWorld.elements, vx = -e[8], vz = -e[10];
    // défilé : seules les plus proches de la caméra sont dessinées en détail
    let far = Infinity; { const D = []; for (const p of people) if (p.drive && p.root.visible) D.push(Math.hypot(p.root.position.x - cx, p.root.position.z - cz)); if (D.length > SHOW[quality]) far = D.sort((x, y) => x - y)[SHOW[quality]]; }
    for (const p of people) {
      if (p.path) walk(p, dt, P);
      if (p.drive) { p.drive(p); if (!p.root.visible) continue; } // défilé : sa place vient de defile.js
      const dx = p.root.position.x - cx, dz = p.root.position.z - cz, d = Math.hypot(dx, dz);
      p.near.visible = d < NEAR[quality] * (p.dance || p.drive ? 1.6 : 1) && !(p.drive && d >= far); p.far.visible = !p.near.visible;
      p.wait += dt;
      if (d > (p.dance ? 30 : STILL) && !p.path && !p.drive) continue;
      if (d > 2 && dx * vx + dz * vz < 0) continue; // derrière la caméra
      if (d > (p.dance || p.drive ? (quality > 1 ? 7 : 15) : quality > 1 ? 6 : HALF) && (frame + p.i) % 2) continue;
      const t = Math.min(p.wait, 0.25); p.wait = 0;
      if (p.id && p.gaze) chatter(p, t, now, P);
      if (p.acts.length > 1 && !p.path && !p.dance && !p.drive && !p.tw && (p.left -= t) < 0) { // de temps en temps, un autre geste
        const from = p.acts[p.k]; p.k = (p.k + 1) % p.acts.length; const to = p.acts[p.k];
        to.reset().play(); to.time = Math.random() * to.getClip().duration; from.crossFadeTo(to, 1.3 + Math.random() * 0.7); p.left = 5 + Math.random() * 12;
      }
      if (p.dance) dance(p, beat, t); else { restore(p); p.mixer.update(t); if (!p.drive) live(p, d < LIFE ? t : 0.0001, P, people); }
      if (p.after) p.after(p, t);
    }
  }
  return { add, step, people, setQuality, refine };
}
