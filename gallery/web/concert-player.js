import {youtubeVideoId} from './venue-settings.js?rev=dcm8.0';

let youtubeApi;
function loadYouTube(){
  if(window.YT?.Player)return Promise.resolve(window.YT);
  if(!youtubeApi)youtubeApi=new Promise((resolve,reject)=>{
    const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';
    const previous=window.onYouTubeIframeAPIReady;
    const timer=setTimeout(()=>{tag.remove();youtubeApi=null;reject(Error('timeout'));},10000);
    window.onYouTubeIframeAPIReady=()=>{clearTimeout(timer);if(typeof previous==='function')previous();resolve(window.YT);};
    tag.onerror=()=>{clearTimeout(timer);tag.remove();youtubeApi=null;reject(Error('unavailable'));};document.head.append(tag);
  });
  return youtubeApi;
}

export function makeConcertPlayer({changed,toggle}){
  const card=document.getElementById('concert-card'),song=document.getElementById('concert-song'),button=document.getElementById('concert-play');
  const host=document.getElementById('concert-video'),link=document.getElementById('concert-external'),status=document.getElementById('concert-status');
  const audio=new Audio();audio.loop=true;audio.preload='none';
  let settings=null,enabled=false,visible=false,wanted=false,generation=0,playing=false,player=null,frame=null;
  let observe=null,videoReady=false,lastKey='';
  function mark(on){playing=on;button.textContent=on?'소리 끄기':'재생';button.setAttribute('aria-pressed',String(on));changed();}
  function stopMedia(){
    generation++;observe?.disconnect();observe=null;videoReady=false;const old=player;player=null;try{old?.destroy?.();}catch{/* The external iframe may already have closed. */}frame=null;host.replaceChildren();host.hidden=true;
    audio.pause();audio.removeAttribute('src');audio.load();mark(false);
  }
  function update(value,inside,allow,sound){
    const previous=settings;settings=value;enabled=inside;visible=allow;wanted=sound;
    const key=JSON.stringify([value.source,value.audio,value.youtubeUrl,inside,allow,sound]);
    card.hidden=!inside;song.textContent=value.title||'공연 음악';
    button.hidden=value.source==='off';link.hidden=!inside||value.source!=='youtube';
    if(!link.hidden)link.href=value.youtubeUrl;else link.removeAttribute('href');
    if(key===lastKey){
      if(previous?.volume!==value.volume){audio.volume=value.volume/100;if(videoReady)player?.setVolume(value.volume);}
      return;
    }
    lastKey=key;stopMedia();status.textContent='';
    if(!inside||!allow)return;
    if(value.source==='off'){status.textContent='지금은 공연 음악을 쉬고 있습니다.';return;}
    if(!sound){status.textContent='공연 음악이 꺼져 있습니다.';return;}
    const token=generation;
    if(value.source==='youtube'){
      const id=youtubeVideoId(value.youtubeUrl);if(!id)return;
      status.textContent='재생이 멈추면 영상의 재생 버튼을 누르세요.';
      const iframe=document.createElement('iframe');iframe.title=(value.title||'UPT 공연장')+' · YouTube';
      iframe.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';iframe.allowFullscreen=true;
      iframe.referrerPolicy='strict-origin-when-cross-origin';
      const url=new URL('https://www.youtube.com/embed/'+id);url.search=new URLSearchParams({enablejsapi:'1',playsinline:'1',controls:'1',origin:location.origin,loop:'1',playlist:id}).toString();
      iframe.src=url.href;frame=iframe;host.hidden=false;host.replaceChildren(iframe);
      void loadYouTube().then(YT=>{
        if(token!==generation||!iframe.isConnected)return;
        player=new YT.Player(iframe,{events:{
          onReady(event){
            if(token!==generation)return;videoReady=true;event.target.setVolume(settings.volume);
            if(typeof IntersectionObserver==='undefined')return;
            observe=new IntersectionObserver(entries=>{
              if(token!==generation||!entries.some(e=>e.isIntersecting&&e.intersectionRatio>.5))return;
              observe.disconnect();observe=null;if(wanted&&visible&&!document.hidden)event.target.playVideo();
            },{threshold:[.51]});observe.observe(iframe);
          },
          onStateChange(event){if(token===generation){mark(event.data===1);if(event.data===1)status.textContent='';}},
          onAutoplayBlocked(){if(token===generation){mark(false);status.textContent='영상의 재생 버튼을 누르면 공연을 들을 수 있습니다.';}},
          onError(){if(token===generation){mark(false);status.textContent='이 영상은 여기서 재생할 수 없습니다. YouTube에서 열어 주세요.';}}
        }});
      }).catch(()=>{if(token===generation)status.textContent='영상의 재생 버튼을 누르거나 YouTube에서 열어 주세요.';});
      return;
    }
    audio.volume=value.volume/100;audio.src=value.source==='upload'?value.audio:'/assets/upt-ensemble.mp3';
    audio.play().then(()=>{if(token===generation)mark(true);}).catch(e=>{
      if(token!==generation)return;mark(false);status.textContent=e.name==='NotAllowedError'?'재생 버튼을 눌러 공연을 시작하세요.':'공연 음원을 불러오지 못했습니다. 재생을 눌러 다시 시도하세요.';
    });
  }
  audio.addEventListener('error',()=>{if(enabled&&visible&&wanted&&audio.getAttribute('src')){mark(false);status.textContent='음원을 불러올 수 없습니다. 재생을 눌러 다시 시도하세요.';}});
  function retry(){
    if(settings?.source==='youtube'&&frame&&wanted&&videoReady){player.playVideo();return;}
    lastKey='';toggle(true);
  }
  button.onclick=()=>playing?toggle(false):retry();
  return {update,retry,isPlaying:()=>playing};
}
