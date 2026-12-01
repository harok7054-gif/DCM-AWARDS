// The tour or sound button supplies the browser's initial playback gesture.
export function makeMusicPlayer(audio,changed,notify){
  let playlist={enabled:false,tracks:[],volume:35,repeat:true},index=0,on=false,serial=0,failures=0;
  const available=()=>playlist.enabled&&playlist.tracks.length>0;
  const refresh=()=>changed(on,on?playlist.tracks[index]?.title:'');
  function stop(){serial++;on=false;audio.pause();refresh();}
  function setPlaylist(value){
    stop();playlist=value;index=0;failures=0;audio.volume=playlist.volume/100;
    audio.removeAttribute('src');audio.load();refresh();
  }
  function loadTrack(){audio.src=playlist.tracks[index].url;audio.volume=playlist.volume/100;}
  async function playCurrent(){
    const n=++serial;
    try{await audio.play();if(serial!==n)return false;on=true;failures=0;refresh();return true;}
    catch(e){if(n!==serial)return false;
      if(e.name==='NotAllowedError'){stop();notify('소리 버튼을 누르면 배경음악을 재생합니다.');}
      else if(e.name!=='AbortError')skipBroken();
      return false;
    }
  }
  function skipBroken(){
    failures++;if(failures>=playlist.tracks.length){stop();notify('재생 가능한 음원을 찾지 못했습니다.');return;}
    index=(index+1)%playlist.tracks.length;loadTrack();void playCurrent();
  }
  audio.addEventListener('ended',()=>{
    if(!on||!available())return;
    if(index===playlist.tracks.length-1&&!playlist.repeat){index=0;stop();audio.removeAttribute('src');return;}
    index=(index+1)%playlist.tracks.length;loadTrack();void playCurrent();
  });
  // Network/decode failures after playback has already started.
  audio.addEventListener('error',()=>{if(on&&audio.error){on=false;skipBroken();}});
  return {available,setPlaylist,stop,async start(){
    if(!available())return false;
    failures=0;if(!audio.getAttribute('src'))loadTrack();
    return playCurrent();
  }};
}
