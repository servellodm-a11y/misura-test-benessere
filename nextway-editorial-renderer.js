(function(root,factory){
  const api=factory();
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.NEXTWAYEditorialRenderer=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const PALETTE=Object.freeze({navy:"#172A45",blue:"#2457D6",light:"#F4F6F9",muted:"#657187",white:"#FFFFFF"});
  const FORMATS=Object.freeze({
    square:Object.freeze({width:1080,height:1080}),
    landscape:Object.freeze({width:1200,height:627})
  });
  function escapeXml(value){
    return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[ch]));
  }
  function cleanText(value,maxLength){
    return String(value??"").replace(/https?:\/\/\S+/gi,"")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,"")
      .replace(/\+?\d[\d\s().-]{7,}\d/g,"")
      .replace(/[\u0000-\u001F\u007F]/g," ")
      .replace(/\s+/g," ").trim().slice(0,maxLength||180);
  }
  function limitWords(value,maxWords){
    const words=cleanText(value,240).split(/\s+/).filter(Boolean);
    return words.length>(maxWords||7)?words.slice(0,maxWords||7).join(" "):words.join(" ");
  }
  function wrapWords(value,maxChars,maxLines){
    const words=cleanText(value,240).split(/\s+/).filter(Boolean);
    const lines=[];let line="";
    for(const word of words){
      const next=line?line+" "+word:word;
      if(next.length>(maxChars||22)&&line){lines.push(line);line=word;}else line=next;
      if(lines.length>=(maxLines||3))break;
    }
    if(line&&lines.length<(maxLines||3))lines.push(line);
    if(lines.length&&(words.join(" ").length>lines.join(" ").length)){
      const last=lines.length-1;lines[last]=lines[last].replace(/[.,;:!?]?$/,"")+"…";
    }
    return lines;
  }
  function renderSvg(input){
    const data=input&&typeof input==="object"?input:{};
    const format=FORMATS[data.format]||FORMATS.square;
    const width=format.width,height=format.height;
    const square=height===width;
    const title=limitWords(data.title||data.theme||"Costruire valore, metodo e innovazione",7);
    const pillar=cleanText(data.pillar||"IDEe, METODO, INNOVAZIONE",48).toUpperCase();
    const brand=cleanText(data.brand||"NEXTWAY AI",32);
    const lines=wrapWords(title,square?22:30,square?3:2);
    const titleSize=square?78:70;
    const startY=square?430:275;
    const lineGap=square?104:92;
    const text=lines.map((line,index)=>'<text x="'+(square?92:100)+'" y="'+(startY+index*lineGap)+'" fill="'+PALETTE.white+'" font-family="Arial,Helvetica,sans-serif" font-size="'+titleSize+'" font-weight="700">'+escapeXml(line)+'</text>').join("");
    const footerY=height-92;
    const circleX=square?860:1030,circleY=square?230:110;
    return '<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" role="img" aria-label="'+escapeXml(brand+" — "+title)+'">'
      +'<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+PALETTE.navy+'"/><stop offset="1" stop-color="'+PALETTE.blue+'"/></linearGradient><linearGradient id="glow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6EA0FF" stop-opacity=".48"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient></defs>'
      +'<rect width="'+width+'" height="'+height+'" fill="url(#bg)"/>'
      +'<circle cx="'+circleX+'" cy="'+circleY+'" r="'+(square?280:230)+'" fill="url(#glow)"/>'
      +'<circle cx="'+circleX+'" cy="'+circleY+'" r="'+(square?205:165)+'" fill="none" stroke="#FFFFFF" stroke-opacity=".20" stroke-width="2"/>'
      +'<path d="'+(square?"M0 820 C260 690 390 1030 700 900 S980 820 1080 760":"M0 500 C280 360 480 620 760 470 S1030 420 1200 350")+'" fill="none" stroke="#FFFFFF" stroke-opacity=".13" stroke-width="3"/>'
      +'<rect x="'+(square?92:100)+'" y="'+(square?145:90)+'" width="'+(square?180:190)+'" height="8" rx="4" fill="#6EA0FF"/>'
      +'<text x="'+(square?92:100)+'" y="'+(square?220:160)+'" fill="#DCE8FF" font-family="Arial,Helvetica,sans-serif" font-size="'+(square?27:24)+'" font-weight="700" letter-spacing="3">'+escapeXml(pillar)+'</text>'
      +text
      +'<text x="'+(square?92:100)+'" y="'+footerY+'" fill="#FFFFFF" fill-opacity=".92" font-family="Arial,Helvetica,sans-serif" font-size="28" font-weight="700">'+escapeXml(brand)+'</text>'
      +'<text x="'+(square?width-92:width-100)+'" y="'+footerY+'" text-anchor="end" fill="#DCE8FF" font-family="Arial,Helvetica,sans-serif" font-size="18">METODO · PERSONE · INNOVAZIONE</text>'
      +'</svg>';
  }
  async function renderPngBlob(input){
    if(typeof Image==="undefined"||typeof document==="undefined")throw new Error("browser_canvas_unavailable");
    const data=input&&typeof input==="object"?input:{};
    const format=FORMATS[data.format]||FORMATS.square;
    const svg=renderSvg(data);
    const url=URL.createObjectURL(new Blob([svg],{type:"image/svg+xml;charset=utf-8"}));
    try{
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("svg_render_failed"));image.src=url;});
      const canvas=document.createElement("canvas");
      canvas.width=format.width;canvas.height=format.height;
      const context=canvas.getContext("2d");
      if(!context)throw new Error("canvas_context_unavailable");
      context.drawImage(image,0,0,format.width,format.height);
      return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("png_export_failed")),"image/png"));
    }finally{URL.revokeObjectURL(url);}
  }
  return Object.freeze({PALETTE,FORMATS,cleanText,limitWords,renderSvg,renderPngBlob});
});
