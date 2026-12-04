export function bindChatInput({form,input,send,error,recovery,retry,discard}, connected, post) {
  let pending=null, sending=false, composing=false, lastCommit=-Infinity;
  let sendAfterCommit=false, commitTimer=0;

  function refresh() {
    send.disabled=!connected() || !!pending || !input.value.trim();
    retry.disabled=!connected() || sending;
  }
  function clearError() {
    recovery.hidden=true;
    error.textContent='';
  }
  async function deliver(message) {
    sending=true;
    clearError();
    refresh();
    try {
      await post(message);
    } catch (failure) {
      if (pending!==message) return;
      sending=false;
      const reason=failure.message==='slow'?'잠시 뒤에 다시 보내 주세요.':
        failure.message==='chat_disabled'?'운영자가 전체 채팅을 잠시 껐습니다.':
        failure.message==='muted'?'운영자가 이 접속의 채팅을 일시 정지했습니다.':'전송을 확인하지 못했습니다.';
      error.textContent='“'+message.body+'” '+reason;
      recovery.hidden=false;
      refresh();
      return;
    }
    if (pending!==message) return;
    pending=null;
    sending=false;
    refresh();
  }
  function submitDraft() {
    const body=input.value.trim();
    if (!connected() || pending || composing || !body || [...body].length>180) return;
    pending={body,nonce:crypto.randomUUID()};
    input.value='';
    void deliver(pending);
  }

  // Some keyboards finish composition before dispatching its confirming Enter.
  const justCommitted=()=>performance.now()-lastCommit<40;
  function flushButtonSend() {
    clearTimeout(commitTimer);
    commitTimer=setTimeout(()=>{
      if (!sendAfterCommit || composing) return;
      sendAfterCommit=false;
      submitDraft();
    },0);
  }
  input.addEventListener('compositionstart',()=>{
    composing=true;
    sendAfterCommit=false;
    lastCommit=-Infinity;
  });
  input.addEventListener('compositionend',()=>{
    composing=false;
    lastCommit=performance.now();
    if (sendAfterCommit) flushButtonSend();
    refresh();
  });
  input.addEventListener('keydown',event=>{
    if (event.key!=='Enter') return;
    if (composing || event.isComposing || event.keyCode===229) {
      // Leave the IME free to commit its marked text. Its implicit submit is guarded below.
      lastCommit=performance.now();
      return;
    }
    if (event.repeat || justCommitted()) event.preventDefault();
  });
  input.addEventListener('keyup',event=>{
    if (event.key==='Enter') lastCommit=-Infinity;
  });
  // A real button activation can commit the keyboard's marked text by moving focus.
  // Send after the corresponding final input event, using the same form submission path.
  send.addEventListener('click',event=>{
    if ((!event.detail && document.activeElement!==send) || (!composing && !justCommitted())) return;
    event.preventDefault();
    sendAfterCommit=true;
    if (composing) input.blur();
    if (!composing) flushButtonSend();
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!justCommitted()) submitDraft();
  });
  input.addEventListener('input',refresh);
  retry.addEventListener('click',()=>{
    if (pending && !sending && connected()) void deliver(pending);
  });
  discard.addEventListener('click',()=>{
    if (sending) return;
    pending=null;
    clearError();
    refresh();
    input.focus({preventScroll:true});
  });
  return {refresh,reset(){
    clearTimeout(commitTimer);
    pending=null;
    sending=composing=sendAfterCommit=false;
    lastCommit=-Infinity;
    input.value='';
    clearError();
    refresh();
  }};
}
