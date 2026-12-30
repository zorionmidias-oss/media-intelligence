/* Gráficos do dash (computador e celular). Depende de Chart.js e de loc/BRL/PCT/NUM/esc da página. */

// ROI em multiplicador: faturamento ÷ investimento → 1,8x. Perto do empate mostra
// 2 casas (0,97x), senão um prejuízo pequeno apareceria como "1,0x".
function fmtX(v){
  if(v==null||!isFinite(v))return'—';
  return loc(v,Math.abs(v-1)<.05&&v!==1?2:1)+'x';
}
function relFmtVal(v,fmtType){
  if(v==null)return'—';
  if(fmtType==='moeda')return BRL(v);
  if(fmtType==='pct')return PCT(v);
  if(fmtType==='x')return fmtX(v);
  if(fmtType==='pp')return loc(v,2)+' p.p.';
  if(fmtType==='int')return NUM(v);
  if(fmtType==='num')return loc(v,2);
  return String(v);
}

// Abrevia números grandes (1,2 mil / 3,4 mi) p/ ticks dos eixos
function relAbbrev(v){
  const a=Math.abs(v);
  if(a>=1e9)return(v/1e9).toLocaleString('pt-BR',{maximumFractionDigits:1})+' bi';
  if(a>=1e6)return(v/1e6).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mi';
  if(a>=1e3)return(v/1e3).toLocaleString('pt-BR',{maximumFractionDigits:1})+' mil';
  return v.toLocaleString('pt-BR',{maximumFractionDigits:Math.abs(v)<10&&v%1!==0?1:0});
}
function relAxisTick(v,fmt){
  if(fmt==='moeda')return'R$ '+relAbbrev(v);
  if(fmt==='x')return fmtX(v);
  if(fmt==='pct')return relAbbrev(v)+'%';
  return relAbbrev(v);
}
// Gradiente vertical de área (linha) e de barra
function relAreaGradient(chart,color){
  const{ctx,chartArea}=chart;if(!chartArea)return color+'22';
  const g=ctx.createLinearGradient(0,chartArea.top,0,chartArea.bottom);
  g.addColorStop(0,color+'5C');g.addColorStop(.5,color+'1F');g.addColorStop(1,color+'00');
  return g;
}
function relBarGradient(chart,color){
  const{ctx,chartArea}=chart;if(!chartArea)return color;
  const g=ctx.createLinearGradient(0,chartArea.top,0,chartArea.bottom);
  g.addColorStop(0,color);g.addColorStop(1,color+'B0');
  return g;
}
// Plugin: linha vertical de crosshair no hover (estilo dashboards enterprise)
const relCrosshairPlugin={
  id:'relCrosshair',
  afterDatasetsDraw(chart){
    const act=chart.tooltip&&chart.tooltip._active;
    if(!act||!act.length)return;
    const x=act[0].element.x,{top,bottom}=chart.chartArea,c=chart.ctx;
    const light=document.documentElement.getAttribute('data-theme')==='light';
    c.save();
    c.beginPath();c.moveTo(x,top);c.lineTo(x,bottom);
    c.lineWidth=1;c.setLineDash([4,4]);
    c.strokeStyle=light?'rgba(0,0,0,.16)':'rgba(255,255,255,.22)';
    c.stroke();c.restore();
  }
};
// Tooltip HTML externo (vidro), reposicionado p/ caber no container
function relExternalTooltip(ctx){
  const{chart,tooltip}=ctx;
  const host=chart.canvas.parentNode;
  let el=host.querySelector('.rel-tip');
  if(!el){el=document.createElement('div');el.className='rel-tip';host.appendChild(el);}
  if(tooltip.opacity===0){el.style.opacity=0;return;}
  const hidden=document.body.classList.contains('values-hidden');
  const title=(tooltip.title&&tooltip.title[0])||'';
  const rows=(tooltip.dataPoints||[]).map(dp=>{
    const ds=dp.dataset,dash=ds.borderDash&&ds.borderDash.length,color=ds.borderColor;
    const val=hidden?'••••':relFmtVal(dp.raw,ds._fmt);
    return`<div class="rel-tip-row"><span class="rel-tip-dot${dash?' dash':''}" style="${dash?`color:${color}`:`background:${color}`}"></span><span class="rel-tip-lbl">${esc(ds.label)}</span><span class="rel-tip-val">${val}</span></div>`;
  }).join('')+(chart.$linhaExtra&&!hidden?chart.$linhaExtra(tooltip.dataPoints?.[0]?.dataIndex):'');
  el.innerHTML=`<div class="rel-tip-title">${esc(title)}</div>${rows}`;
  el.style.opacity=1;
  const cw=host.clientWidth,tw=el.offsetWidth,th=el.offsetHeight;
  let left=chart.canvas.offsetLeft+tooltip.caretX-tw/2;
  left=Math.max(4,Math.min(left,cw-tw-4));
  let top=chart.canvas.offsetTop+tooltip.caretY-th-16;
  if(top<2)top=chart.canvas.offsetTop+tooltip.caretY+16;
  el.style.left=left+'px';el.style.top=top+'px';
}


// Linhas com área em degradê, sem grade vertical, com guia e balão no toque.
// series: [{label,data,cor,fmt,area,barra,tracejado,oculto,eixo:'yL'|'yR',id}]
// op.base: linha de referência (ROI = 1x empata); abaixo dela a área fica vermelha.
function graficoLinhas(canvas,labels,series,op={}){
  canvas.parentNode.querySelector('.rel-tip')?.remove(); // balão do gráfico anterior ficaria na tela mostrando valores
  const claro=document.documentElement.getAttribute('data-theme')==='light';
  const grade=claro?'rgba(15,23,42,.07)':'rgba(255,255,255,.06)',tinta=claro?'rgba(0,0,0,.55)':'rgba(255,255,255,.5)';
  const fundo=claro?'#FFFFFF':'#0A0A0D',ruim=claro?'#E5484D':'#FF6B7A';
  const fonte={family:'Poppins,system-ui,sans-serif',size:op.fonte||11};
  const oculto=()=>document.body.classList.contains('values-hidden');
  const base=op.base;
  const area=(chart,cor)=>{
    if(base==null||!chart.chartArea)return relAreaGradient(chart,cor);
    const{ctx,chartArea:{top,bottom},scales}=chart,g=ctx.createLinearGradient(0,top,0,bottom);
    const t=Math.min(Math.max(((scales.yL?scales.yL.getPixelForValue(base):bottom)-top)/((bottom-top)||1),0),1);
    g.addColorStop(0,cor+'5C');g.addColorStop(t,cor+'00');g.addColorStop(t,ruim+'00');g.addColorStop(1,ruim+'5C');
    return g;
  };
  const datasets=series.map((x,i)=>{
    let ult=-1;x.data.forEach((v,j)=>{if(v!=null)ult=j;});
    if(x.barra)return{type:'bar',label:x.label,_id:x.id,_fmt:x.fmt,data:x.data,hidden:!!x.oculto,yAxisID:x.eixo||'yL',order:10+i,
      borderColor:x.cor,borderWidth:0,backgroundColor:c=>relBarGradient(c.chart,x.cor),hoverBackgroundColor:x.cor,
      borderRadius:{topLeft:4,topRight:4},maxBarThickness:18,categoryPercentage:.72,barPercentage:.9};
    return{type:'line',label:x.label,_id:x.id,_fmt:x.fmt,data:x.data,hidden:!!x.oculto,yAxisID:x.eixo||'yL',order:i,
      borderColor:x.cor,borderWidth:x.tracejado?1.75:2.5,borderDash:x.tracejado?[5,5]:[],borderCapStyle:'round',borderJoinStyle:'round',
      segment:base!=null&&!x.tracejado?{borderColor:c=>c.p1.parsed.y<base?ruim:undefined}:undefined,
      backgroundColor:x.area?(c=>area(c.chart,x.cor)):'transparent',fill:x.area?(base!=null?{value:base}:'origin'):false,
      cubicInterpolationMode:'monotone',spanGaps:true,
      pointRadius:c=>x.ponto&&c.dataIndex===ult?4:0,pointHoverRadius:5,pointHitRadius:12,
      pointBackgroundColor:c=>base!=null&&x.data[c.dataIndex]<base?ruim:x.cor,pointBorderColor:fundo,pointBorderWidth:2,
      pointHoverBorderColor:fundo,pointHoverBorderWidth:2.5};
  });
  const eixo=(id,pos)=>{
    const ds=c=>c.chart.data.datasets.find((d,i)=>d.yAxisID===id&&c.chart.isDatasetVisible(i));
    return{display:'auto',position:pos,grid:{color:c=>base!=null&&c.tick&&c.tick.value===base?tinta:grade,drawTicks:false,drawOnChartArea:id==='yL'},border:{display:false},
      ticks:{color:tinta,font:fonte,padding:8,maxTicksLimit:op.ticksY||5,callback:function(v){const d=ds(this);return oculto()?'••':relAxisTick(v,d?d._fmt:'num');}}};
  };
  const scales={x:{offset:series.some(x=>x.barra),grid:{display:false},border:{display:false},ticks:{color:tinta,font:fonte,padding:6,maxRotation:0,autoSkip:true,maxTicksLimit:op.ticksX||12}},yL:eixo('yL','left')};
  if(series.some(x=>x.eixo==='yR'))scales.yR=eixo('yR','right');
  const chart=new Chart(canvas,{type:'line',data:{labels,datasets},plugins:[relCrosshairPlugin],options:{
    responsive:true,maintainAspectRatio:false,layout:{padding:{top:8,right:6}},
    animation:matchMedia('(prefers-reduced-motion: reduce)').matches?false:{duration:650,easing:'easeOutQuart'},
    interaction:{mode:'index',intersect:false},
    plugins:{legend:{display:false},tooltip:{enabled:false,external:relExternalTooltip,mode:'index',intersect:false}},scales}});
  chart.$linhaExtra=op.extra;
  return chart;
}
const COR_ONTEM='#8A93A6';
function corHoje(){return document.documentElement.getAttribute('data-theme')==='light'?'#0A7BC2':'#5AC8FA';}
