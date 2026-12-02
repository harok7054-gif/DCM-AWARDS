import {mountAwards} from './award-panel.js?rev=dcm8.3';
const params=new URL(location.href).searchParams;
mountAwards(document.getElementById('awards-panel'),{roundId:params.get('round'),workId:params.get('work'),standalone:true});
