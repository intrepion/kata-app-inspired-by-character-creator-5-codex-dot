// Generated browser runtime; edit app.ts and run npm run build:runtime.
// Source SHA-256: 8bccb2292a06e266b2132bab5ac72ba92a28b4b45e968b009b3419b7cc02643f; output SHA-256: 5e32977419a67846acdcb03efdc2afdb1009a22ea5fd7f686868ed9059908512
import { defaults, ranges, eyeControlDefaults, expressionDefaults, presets, parseProject, History, LEGACY_NOTICE } from './project.js';
const qa = new URLSearchParams(location.search).has('qa'), STORAGE_KEY = 'kata-persona-v2' + (qa ? '-qa' : ''), OLD_KEY = 'kata-persona-v1' + (qa ? '-qa' : '');
// The app is paired with the fixed controls in index.html.
const $ = (id) => document.getElementById(id);
const input = (id) => $(id);
const button = (id) => $(id);
const stage = $('stage');
let preview, ready = false, focus = 'body', p = { ...defaults }, dirty = false, storageOK = true, yaw = p.yaw, drag = null, frame = 0, restoreNotice = '';
const errorMessage = (error) => error instanceof Error ? error.message : String(error);
try {
    const saved = localStorage.getItem(STORAGE_KEY), old = saved === null ? localStorage.getItem(OLD_KEY) : null;
    if (saved !== null || old !== null) {
        const restored = parseProject(saved ?? old);
        p = restored.project;
        restoreNotice = restored.notice || 'Project restored from this browser.';
        if (old !== null)
            localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    }
}
catch (error) {
    storageOK = false;
    restoreNotice = 'Stored project could not be restored: ' + errorMessage(error) + ' Your stored copy has not been changed.';
}
yaw = p.yaw;
const history = new History(p), labels = { height: 'Overall height', build: 'Body build', shoulders: 'Shoulder width', jaw: 'Jaw shape', nose: 'Nose shape', eyes: 'Eye shape', headWidth: 'Head width', headHeight: 'Head height', cheeks: 'Cheek fullness', chin: 'Chin length', noseWidth: 'Nose width', noseProjection: 'Nose projection', eyeSpacing: 'Eye spacing', browHeight: 'Brow height', lips: 'Lip fullness', blinkLeft: 'Blink · anatomical left', blinkRight: 'Blink · anatomical right', gazeHorizontal: 'Gaze · horizontal', gazeVertical: 'Gaze · vertical', smile: 'Smile', frown: 'Frown', browRaise: 'Raise brows', browFurrow: 'Furrow brows' };
const eyeKeys = Object.keys(eyeControlDefaults), expressionKeys = Object.keys(expressionDefaults), poseKeys = [...eyeKeys, ...expressionKeys];
const sliderEntries = Object.entries(ranges);
const sliderKeys = Object.keys(ranges);
const colors = ['skin', 'outfit', 'pants', 'hairColor', 'eyeColor'];
const viewKeys = ['body', 'face'];
function sliderMarkup([k, [a, b]]) { return `<label class="range" for="${k}"><span>${labels[k]}<output id="${k}-value" for="${k}"></output></span><input type="range" id="${k}" min="${a}" max="${b}" step="0.01" aria-label="${labels[k]}"${eyeKeys.includes(k) ? ' aria-describedby="eyes-note"' : expressionKeys.includes(k) ? ' aria-describedby="expressions-note"' : ''}></label>`; }
$('sliders').innerHTML = sliderEntries.filter(([key]) => !poseKeys.includes(key)).map(sliderMarkup).join('');
$('eye-sliders').innerHTML = sliderEntries.filter(([key]) => eyeKeys.includes(key)).map(sliderMarkup).join('');
$('expression-sliders').innerHTML = sliderEntries.filter(([key]) => expressionKeys.includes(key)).map(sliderMarkup).join('');
function say(s) { $('status').textContent = s; }
function saveLocal() { try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...p, yaw }));
    storageOK = true;
}
catch {
    storageOK = false;
    say('Browser storage is unavailable. Download your project to keep it.');
} }
function syncGarment() { const skirt = p.lowerGarment === 'skirt'; input('lowerGarment').value = p.lowerGarment; $('skirt-controls').hidden = !skirt; input('skirtSwing').disabled = !skirt; input('skirtSwing').value = String(p.skirtSwing); $('skirtSwing-value').textContent = p.skirtSwing === 0 ? 'Neutral' : (p.skirtSwing * 180 / Math.PI).toFixed(1) + '°'; }
function sync() { for (const k of sliderKeys) {
    input(k).value = String(p[k]);
    $(k + '-value').textContent = Math.round(p[k] * 100) + '%';
} for (const k of ['name', ...colors, 'hair'])
    input(k).value = p[k]; syncGarment(); document.querySelectorAll('[data-pose]').forEach(b => { const selected = b.dataset.pose === p.pose; b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', String(selected)); }); document.querySelectorAll('[data-preset]').forEach(b => { const selected = Object.entries(presets[b.dataset.preset]).every(([k, v]) => k === 'yaw' || p[k] === v); b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', String(selected)); }); $('character-title').textContent = p.name; $('pose-label').textContent = ({ relaxed: 'Neutral A-pose · ready to customize', tpose: 'Room to move', wave: 'A friendly first impression', stride: 'Somewhere new to go' })[p.pose]; button('undo').disabled = history.index === 0; button('redo').disabled = history.index === history.states.length - 1; $('legacy-notice').hidden = !p.legacySource; $('legacy-notice').textContent = p.legacySource ? LEGACY_NOTICE : ''; if (preview) {
    try {
        preview.update(p);
        $('mesh-count').textContent = preview.triangleCount.toLocaleString() + ' TRIANGLES' + (preview.info.mode === 'software' ? ' · CPU' : '');
    }
    catch (error) {
        failPreview(error);
    }
} draw(); }
function commit(msg = 'Character updated. Saved in this browser.') { restoreNotice = ''; p.yaw = yaw; history.push(p); dirty = true; saveLocal(); sync(); if (storageOK)
    say(msg); }
function draw() { cancelAnimationFrame(frame); frame = requestAnimationFrame(render); }
function failPreview(error) { ready = false; $('load-state').hidden = false; $('load-state').classList.add('error'); $('load-state').textContent = 'Human preview unavailable. ' + errorMessage(error) + ' Reload to try again.'; button('export').disabled = true; button('snapshot').disabled = true; say('The human asset could not be displayed. Project save and editing remain available.'); }
function render() { try {
    preview?.render(yaw, focus);
}
catch (error) {
    failPreview(error);
} }
for (const key of viewKeys)
    $('focus-' + key).onclick = () => { focus = key; for (const value of viewKeys)
        $('focus-' + value).setAttribute('aria-pressed', String(focus === value)); draw(); };
for (const k of sliderKeys) {
    $(k).addEventListener('input', () => { p[k] = Number(input(k).value); sync(); });
    $(k).addEventListener('change', () => commit());
}
for (const k of colors) {
    $(k).addEventListener('input', () => { p[k] = input(k).value; sync(); });
    $(k).addEventListener('change', () => commit());
}
$('name').addEventListener('change', () => { p.name = input('name').value.trim() || 'Untitled'; commit(); });
$('hair').addEventListener('change', () => { p.hair = input('hair').value; commit(); });
$('lowerGarment').addEventListener('change', () => { p.lowerGarment = input('lowerGarment').value; commit(); });
$('skirtSwing').addEventListener('input', () => { p.skirtSwing = Number(input('skirtSwing').value); sync(); });
$('skirtSwing').addEventListener('change', () => commit());
document.querySelectorAll('[data-pose]').forEach(b => b.onclick = () => { p.pose = b.dataset.pose; commit(); });
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => { p = { ...presets[b.dataset.preset], yaw }; commit('Archetype loaded. Undo to return to your previous character.'); });
$('reset-eyes').onclick = () => { Object.assign(p, eyeControlDefaults); commit('Eyes reset to neutral. Saved in this browser.'); };
$('reset-expressions').onclick = () => { Object.assign(p, expressionDefaults); commit('Expressions reset to neutral. Saved in this browser.'); };
$('randomize').onclick = () => { for (const [k, [a, b]] of sliderEntries.filter(([key]) => !poseKeys.includes(key))) {
    const mid = (a + b) / 2;
    p[k] = Math.round((mid + (Math.random() - .5) * (b - a) * .6) * 100) / 100;
} p.hair = Math.random() < .8 ? 'crop' : 'none'; commit('A new variation. Keep exploring.'); };
for (const id of ['undo', 'redo'])
    $(id).onclick = () => { p = history[id](); yaw = p.yaw; dirty = true; saveLocal(); sync(); say(id === 'undo' ? 'Undid character edit.' : 'Redid character edit.'); };
function setView(v) { yaw = ((v + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; draw(); saveLocal(); }
for (const [id, v] of Object.entries({ front: 0, side: Math.PI / 2, back: Math.PI, 'reset-view': .32 }))
    $(id).onclick = () => setView(v);
stage.addEventListener('pointerdown', e => { drag = { x: e.clientX, yaw }; stage.setPointerCapture(e.pointerId); });
stage.addEventListener('pointermove', e => { if (drag) {
    yaw = drag.yaw + (e.clientX - drag.x) * .012;
    draw();
} });
const end = () => { drag = null; saveLocal(); };
stage.addEventListener('pointerup', end);
stage.addEventListener('pointercancel', end);
stage.addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) {
    e.preventDefault();
    setView(yaw + (e.key === 'ArrowLeft' ? -.1 : .1));
} });
function download(data, name, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
function filename() { return p.name.replace(/[^a-z0-9_-]/gi, '-').slice(0, 50) || 'character'; }
$('save').onclick = () => { download(JSON.stringify({ ...p, yaw }, null, 2), filename() + '.persona', 'application/json'); dirty = false; say('Editable version 2 project downloaded.'); };
$('export').onclick = async () => { if (!ready || !preview)
    return; button('export').disabled = true; const editControls = [...document.querySelectorAll('.left input,.right input,.right select,.right button,[data-preset],#undo,#redo,#open')]; const disabledBefore = editControls.map(control => control.disabled); editControls.forEach(control => control.disabled = true); say('Preparing textured, rigged GLB…'); try {
    const name = filename(), data = await preview.exportGLB(p.name);
    download(data, name + '.glb', 'model/gltf-binary');
    say('GLB downloaded with skin textures, rig, morph targets and pose. Browser skin backlight is not exported.');
}
catch (error) {
    say('GLB export failed: ' + errorMessage(error));
}
finally {
    editControls.forEach((control, index) => control.disabled = disabledBefore[index]);
    button('export').disabled = !ready;
} };
$('snapshot').onclick = () => { if (!ready)
    return; render(); try {
    stage.toBlob(blob => { if (blob) {
        download(blob, filename() + '.png', 'image/png');
        say('Character preview downloaded as PNG.');
    }
    else
        say('PNG export failed. Try reloading the preview.'); });
}
catch (error) {
    say('PNG export failed: ' + errorMessage(error));
} };
$('open').onclick = () => $('file').click();
$('file').onchange = async (e) => { const target = e.target; const file = target.files[0]; target.value = ''; if (!file)
    return; try {
    if (file.size > 100000)
        throw Error('Project must be 100 KB or smaller.');
    const next = parseProject(await file.text());
    if (dirty && !confirm('Replace the current character? You can undo after opening.'))
        return;
    p = next.project;
    yaw = p.yaw;
    commit(next.notice || 'Project opened.');
}
catch (err) {
    say('Could not open: ' + errorMessage(err));
} };
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
    e.preventDefault();
    $('save').click();
} if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '')) {
    e.preventDefault();
    $(e.shiftKey ? 'redo' : 'undo').click();
} });
stage.addEventListener('previewerror', e => failPreview(new Error(e.detail)));
new ResizeObserver(draw).observe(stage);
sync();
if (restoreNotice)
    say(restoreNotice);
async function load() { try {
    const { createHumanRenderer } = await import('./human-renderer.js');
    preview = await createHumanRenderer(stage);
    preview.update(p);
    preview.render(yaw, focus);
    ready = true;
    $('load-state').hidden = true;
    button('export').disabled = false;
    button('snapshot').disabled = false;
    sync();
    say(restoreNotice || (preview.info.mode === 'software' ? 'Human ready in software preview. Reduced lighting; textured, rigged GLB export is unchanged.' : 'Human foundation ready. UV textures · weighted rig · GLB export.'));
    stage.dataset.mode = preview.info.mode;
    document.querySelector('.view-top>span').textContent = preview.info.mode === 'software' ? 'HUMAN WORKSPACE · SOFTWARE' : 'HUMAN WORKSPACE · WEBGL';
}
catch (error) {
    failPreview(error);
} }
load();
window.addEventListener('pagehide', event => { if (!event.persisted)
    preview?.dispose(); });
