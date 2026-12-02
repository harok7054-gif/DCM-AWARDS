import {mountAwards} from './award-panel.js?rev=dcm8.1';
const params=new URL(location.href).searchParams;
mountAwards(document.getElementById('awards-panel'),{roundId:params.get('round'),workId:params.get('work'),standalone:true});
