const DB_NAME='energos-audio-v1', STORE='tracks';
let db, tracks=[], currentId=null, currentUrl=null, tab='library', shuffle=false, repeat=false;
const $=id=>document.getElementById(id), audio=$('audio');
function toast(s){const t=$('toast');t.textContent=s;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function openDB(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function tx(mode='readonly'){return db.transaction(STORE,mode).objectStore(STORE)}
function allTracks(){return new Promise((resolve,reject)=>{const r=tx().getAll();r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.added-a.added));r.onerror=()=>reject(r.error)})}
function saveTrack(t){return new Promise((resolve,reject)=>{const r=tx('readwrite').put(t);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
function removeTrack(id){return new Promise((resolve,reject)=>{const r=tx('readwrite').delete(id);r.onsuccess=resolve;r.onerror=()=>reject(r.error)})}
function fmt(n){if(!Number.isFinite(n))return '0:00';return Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
async function refresh(){tracks=await allTracks();render()}
function render(){
 const shown=tab==='favorites'?tracks.filter(t=>t.favorite):tracks;
 $('sectionTitle').textContent=tab==='favorites'?'Избранное':'Моя музыка';
 $('trackCount').textContent=shown.length?`${shown.length} ${shown.length===1?'композиция':'композиций'} · хранятся на устройстве`:'Пока пусто — добавь первый трек';
 $('empty').style.display=shown.length?'none':'block';
 $('trackList').innerHTML=shown.map(t=>`<li class="track ${t.id===currentId?'selected':''}" data-id="${t.id}"><div class="track-cover">♫</div><div class="track-info"><strong>${esc(t.title)}</strong><span>${esc(t.artist||'Неизвестный исполнитель')} · ${fmt(t.duration)}</span></div><button class="row-play" aria-label="Воспроизвести">${t.id===currentId&&!audio.paused?'Ⅱ':'▶'}</button><button class="row-fav" aria-label="Избранное">${t.favorite?'♥':'♡'}</button><button class="row-del" aria-label="Удалить">⋯</button></li>`).join('');
 $('storageStatus').textContent=`${tracks.length} трек(ов) сохранено`;
 updateFavoriteButton();
}
function updateFavoriteButton(){const t=tracks.find(x=>x.id===currentId);$('favoriteCurrent').textContent=t?.favorite?'♥':'♡'}
async function chooseFiles(list){if(!list?.length)return;let added=0;for(const f of list){if(!f.type.startsWith('audio/')&&!/\.(mp3|m4a|aac|wav|flac|ogg|opus)$/i.test(f.name))continue;const title=f.name.replace(/\.[^.]+$/,'');await saveTrack({id:crypto.randomUUID(),title,artist:'Импортированный файл',duration:0,mime:f.type||'audio/mpeg',blob:f,favorite:false,added:Date.now()});added++}await refresh();toast(added?`Добавлено: ${added}`:'Подходящие аудиофайлы не найдены');}
async function playTrack(id){const t=tracks.find(x=>x.id===id);if(!t)return;if(currentId===id&&audio.src){if(audio.paused)audio.play();else audio.pause();return}if(currentUrl)URL.revokeObjectURL(currentUrl);currentId=id;currentUrl=URL.createObjectURL(t.blob);audio.src=currentUrl;audio.play().catch(()=>toast('Нажми ▶, чтобы начать воспроизведение'));$('currentTitle').textContent=t.title;$('currentArtist').textContent=t.artist||'Неизвестный исполнитель';$('cover').textContent='♫';if('mediaSession'in navigator){navigator.mediaSession.metadata=new MediaMetadata({title:t.title,artist:t.artist||'МУЗИКА ЭНЕРГОС'});navigator.mediaSession.setActionHandler('play',()=>audio.play());navigator.mediaSession.setActionHandler('pause',()=>audio.pause());navigator.mediaSession.setActionHandler('previoustrack',prev);navigator.mediaSession.setActionHandler('nexttrack',next)}render()}
function next(){if(!tracks.length)return;let i=tracks.findIndex(t=>t.id===currentId);if(shuffle)i=Math.floor(Math.random()*tracks.length);else i=(i+1)%tracks.length;playTrack(tracks[i].id)}
function prev(){if(audio.currentTime>3){audio.currentTime=0;return}let i=tracks.findIndex(t=>t.id===currentId);i=(i-1+tracks.length)%tracks.length;if(tracks[i])playTrack(tracks[i].id)}
$('addHero').onclick=$('addEmpty').onclick=()=>$('fileInput').click();
$('fileInput').addEventListener('change',e=>{chooseFiles(e.target.files);e.target.value=''});
$('trackList').addEventListener('click',async e=>{const li=e.target.closest('.track');if(!li)return;const id=li.dataset.id;if(e.target.closest('.row-fav')){const t=tracks.find(x=>x.id===id);t.favorite=!t.favorite;await saveTrack(t);await refresh()}else if(e.target.closest('.row-del')){if(confirm('Удалить эту композицию из библиотеки?')){await removeTrack(id);if(currentId===id){audio.pause();audio.removeAttribute('src');currentId=null;$('currentTitle').textContent='Выбери композицию';$('currentArtist').textContent='Твоя библиотека'}await refresh()}}else playTrack(id)});
document.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));render()});
$('play').onclick=()=>{if(!currentId){if(tracks[0])playTrack(tracks[0].id);else toast('Сначала добавь музыку');return}audio.paused?audio.play():audio.pause()};
$('next').onclick=next;$('prev').onclick=prev;
$('shuffle').onclick=()=>{shuffle=!shuffle;$('shuffle').classList.toggle('on',shuffle);toast(shuffle?'Перемешивание включено':'Перемешивание выключено')};
$('repeat').onclick=()=>{repeat=!repeat;audio.loop=repeat;$('repeat').classList.toggle('on',repeat);toast(repeat?'Повтор включён':'Повтор выключен')};
$('favoriteCurrent').onclick=async()=>{const t=tracks.find(x=>x.id===currentId);if(!t)return;t.favorite=!t.favorite;await saveTrack(t);await refresh()};
audio.addEventListener('play',()=>{$('play').textContent='Ⅱ';render()});audio.addEventListener('pause',()=>{$('play').textContent='▶';render()});
audio.addEventListener('timeupdate',()=>{$('currentTime').textContent=fmt(audio.currentTime);$('seek').value=audio.duration?audio.currentTime/audio.duration*1000:0});
audio.addEventListener('loadedmetadata',async()=>{const t=tracks.find(x=>x.id===currentId);if(t){t.duration=audio.duration||0;await saveTrack(t);$('duration').textContent=fmt(audio.duration);render()}});
audio.addEventListener('ended',()=>{if(!repeat)next()});
$('seek').oninput=e=>{if(audio.duration)audio.currentTime=audio.duration*e.target.value/1000};
(async()=>{try{db=await openDB();await refresh();if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});}catch(e){toast('Не удалось открыть локальную библиотеку')}})();
