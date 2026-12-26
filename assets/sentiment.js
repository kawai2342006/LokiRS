// CNN's US-stock index only. Date-only observations never get an invented clock time.
export function createSentiment(options) {
  const doc=options.document, win=doc.defaultView;
  const target=doc.querySelector('#sentiment-content');
  const state={file:null,fallback:null,error:false,loading:false};
  const macroURL='https://en.macromicro.me/charts/50108/cnn-fear-and-greed';
  const cnnURL='https://www.cnn.com/markets/fear-and-greed';
  const mirrorURL='https://github.com/whit3rabbit/fear-greed-data';
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const numeric=value=>Number.isFinite(value)&&value>=0&&value<=100;
  const format=value=>numeric(value)?value.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2}):'—';
  const day=data=>data?.observationDate||data?.asOf?.slice(0,10);
  function usable(data){
    const observed=day(data),stamp=Date.parse(observed),today=new Date().toISOString().slice(0,10);
    return data&&['ok','stale'].includes(data.status)&&numeric(data.value)&&['MacroMicro','CNN','CNN Mirror'].includes(data.source)&&
      (data.indexId==='cnn-us-fear-greed'||(!data.indexId&&data.source==='CNN'))&&
      typeof observed==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(observed)&&Number.isFinite(stamp)&&
      new Date(stamp).toISOString().slice(0,10)===observed&&observed<=today;
  }
  function selected(){
    const candidates=[state.file,state.fallback].filter(usable);
    const result=candidates.sort((a,b)=>day(b).localeCompare(day(a)))[0];
    if(!result)return null;
    const old=Math.floor(Date.now()/86400000)-Math.floor(Date.parse(day(result))/86400000)>7;
    return state.error||old?{...result,status:'stale'}:result;
  }
  function sourceLabel(data){return data?.source==='MacroMicro'?'MacroMicro（轉載 CNN）':data?.source==='CNN Mirror'?'公開鏡像（轉載 CNN）':'CNN';}
  function dateLabel(data){
    const observed=day(data);
    if(data.asOfPrecision==='date'||/^\d{4}-\d{2}-\d{2}$/.test(data.asOf||''))return '資料日期 '+observed;
    try{
      const time=new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(data.asOf));
      return '資料日期 '+observed+' · '+time+' HKT';
    }catch{return '資料日期 '+observed;}
  }
  function render(){
    const data=selected();
    const tag=doc.querySelector('#sentiment-source')||doc.querySelector('.sentiment-panel .source-tag');
    if(tag){tag.textContent='CNN · 0–100';tag.title=data?'來源：'+sourceLabel(data):'公開來源暫未提供';}
    if(data){
      const value=data.value;
      const labels={'extreme fear':'極度恐懼',fear:'恐懼',neutral:'中性',greed:'貪婪','extreme greed':'極度貪婪'};
      const label=labels[String(data.rating||'').toLowerCase()]||(value<=25?'極度恐懼':value<45?'恐懼':value<=55?'中性':value<=75?'貪婪':'極度貪婪');
      const url=data.source==='MacroMicro'?macroURL:data.source==='CNN Mirror'?mirrorURL:cnnURL;
      const stale=data.status==='stale'||state.error;
      const previousLabel=data.previousLabel==='上一筆'?'上一筆':'前收';
      const history=[
        [previousLabel,data.previousClose,data.previousAsOf],['一週前',data.weekAgo,data.weekAgoAsOf],['一月前',data.monthAgo,data.monthAgoAsOf]
      ];
      const clamped=Math.max(0,Math.min(100,value));
      const angleDeg=-90+(clamped/100)*180;
      const toneClass=value<45?'negative':value>55?'positive':'neutral';
      const arcTotal=282.74;
      const arcDash=((clamped/100)*arcTotal).toFixed(2);
      const gaugeSVG=`<div class="sentiment-gauge ${toneClass}" role="img" aria-label="恐懼與貪婪指數 ${format(value)}，${label}"><svg viewBox="0 0 220 126" class="sentiment-gauge-svg" aria-hidden="true"><defs><linearGradient id="loki-fg-grad" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#f18a73"/><stop offset="30%" stop-color="#dba15d"/><stop offset="52%" stop-color="#cdb477"/><stop offset="100%" stop-color="#8ddd9b"/></linearGradient><filter id="loki-fg-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="220" height="126"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs><path class="gauge-bg-arc" d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="rgba(205,180,119,.16)" stroke-width="11" stroke-linecap="round"/><path class="gauge-color-arc" d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="url(#loki-fg-grad)" stroke-width="11" stroke-linecap="round" opacity=".32"/><path class="gauge-active-arc" d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="url(#loki-fg-grad)" stroke-width="11" stroke-linecap="round" stroke-dasharray="${arcDash} ${arcTotal}" filter="url(#loki-fg-glow)"/><g class="gauge-ticks" stroke="rgba(240,230,203,.38)" stroke-width="1.2"><line x1="20" y1="110" x2="29" y2="110"/><line x1="46.4" y1="46.4" x2="52.7" y2="52.7"/><line x1="110" y1="20" x2="110" y2="29"/><line x1="173.6" y1="46.4" x2="167.3" y2="52.7"/><line x1="200" y1="110" x2="191" y2="110"/></g><g class="gauge-needle-group" transform="rotate(${angleDeg.toFixed(2)} 110 110)"><polygon points="107.6,110 110,32 112.4,110" fill="#fff7e2" filter="url(#loki-fg-glow)"/><circle cx="110" cy="110" r="6.8" fill="#07130f" stroke="#cdb477" stroke-width="2.2"/><circle cx="110" cy="110" r="2.6" fill="#fff7e2"/></g></svg><div class="sentiment-readout"><strong class="numeric ${value<45?'negative':value>55?'positive':''}">${format(value)}</strong><span class="sentiment-badge ${toneClass}">${label}</span></div></div>`;
      target.innerHTML=`${gaugeSVG}<div class="scale-labels"><span>極度恐懼</span><span>中性</span><span>極度貪婪</span></div><div class="sentiment-history">${history.map(([label,v,date])=>`<span title="${numeric(v)?esc(date||'來源提供的參考值'):'來源未提供'}">${label} <b>${format(v)}</b></span>`).join('')}</div>${stale?'<p class="panel-footnote"><span class="unavailable-badge">舊值</span> 暫未更新，保留上次資料。</p>':''}<p class="panel-footnote">CNN 原指數 · ${esc(dateLabel(data))} · <a class="external-link" href="${url}" target="_blank" rel="noopener">來源：${esc(sourceLabel(data))} ↗</a></p>`;
    }else{
      target.innerHTML=`<div class="unavailable-visual"><div class="gauge-placeholder"><span>—</span></div><span class="unavailable-badge">來源暫未提供</span></div><p class="unavailable-note">公開來源暫未能取得有效數據。已有觀測值時會保留原日期；缺值不會自行合成。</p><a class="external-link" href="${macroURL}" target="_blank" rel="noopener">到 MacroMicro 查看 ↗</a><br><a class="external-link" href="${cnnURL}" target="_blank" rel="noopener">到 CNN 查看 ↗</a>`;
    }
    options.onUpdate?.();
  }
  async function load(manual=false){
    if(state.loading)return;state.loading=true;
    try{
      const response=await options.fetch(`./data/sentiment.json?t=${Date.now()}`,{cache:'no-store',signal:win.AbortSignal.timeout(20000)});
      if(!response.ok)throw new Error('Sentiment snapshot not available');
      const data=await response.json();
      if(data.schemaVersion!==1||data.indexId!=='cnn-us-fear-greed'||(!usable(data)&&data.status!=='unavailable'))throw new Error('Invalid sentiment snapshot');
      state.file=data;state.error=false;render();
      if(manual)options.toast?.('已檢查情緒資料發布快照。');
    }catch{
      state.error=true;render();
      if(manual&&selected())options.toast?.('情緒資料暫未更新，已保留原有觀測值。');
    }finally{state.loading=false;}
  }
  return {load,setFallback(data){state.fallback=data;render();},get data(){return selected();}};
}
