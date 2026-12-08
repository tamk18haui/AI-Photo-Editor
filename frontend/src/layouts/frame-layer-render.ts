// LUMINA_V62_FRAME_LAYER
export function drawFrameLayer(ctx:CanvasRenderingContext2D,id:string,w:number,h:number,opacity=1):void {
  ctx.save();
  try {
    ctx.globalAlpha=Math.max(0,Math.min(1,opacity));ctx.filter='none';ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.shadowBlur=0; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(10, w * .025);
        if (id === 'simple') { ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth); }
        if (id === 'polaroid') { ctx.fillStyle = '#fff'; const border = Math.round(w * .055); ctx.fillRect(0, 0, w, border); ctx.fillRect(0, 0, border, h); ctx.fillRect(w - border, 0, border, h); ctx.fillRect(0, h - Math.round(w * .16), w, Math.round(w * .16)); }
        if (id === 'film') { ctx.fillStyle = '#151515'; const b = Math.round(w * .07); ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b); ctx.fillStyle = '#f4f4f4'; for (let x = b / 2; x < w; x += b * 2) { ctx.fillRect(x, Math.round(b * .24), b * .65, b * .52); ctx.fillRect(x, h - Math.round(b * .76), b * .65, b * .52); } }
        if (['minimal', 'gold', 'noir', 'editorial', 'rounded', 'double', 'vintage', 'neon', 'pastel', 'postcard'].includes(id)) {
          const pad = Math.max(5, w * .032);
          const line = (color: string, width: number, space: number) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.strokeRect(space, space, w - 2 * space, h - 2 * space); };
          if (id === 'minimal') line('#ffffff', Math.max(3, w * .008), pad);
          if (id === 'gold') { line('#e4b75c', Math.max(6, w * .015), pad); line('#fff4c8', Math.max(2, w * .004), pad + w * .025); }
          if (id === 'noir') { line('#15151d', Math.max(16, w * .06), pad); line('#f9f9ff', Math.max(2, w * .003), pad + w * .025); }
          if (id === 'editorial') { line('#ffffff', Math.max(10, w * .045), pad); ctx.fillStyle = '#fff'; ctx.fillRect(0, h * .86, w, h * .14); ctx.fillStyle = '#222'; ctx.font = `bold ${Math.max(14, Math.round(w * .037))}px Georgia`; ctx.fillText('THE PHOTO EDIT', w * .07, h * .93); }
          if (id === 'rounded') { ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(12, w * .033); ctx.beginPath(); ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.max(16, w * .07)); ctx.stroke(); }
          if (id === 'double') { line('#fff', Math.max(4, w * .014), pad); line('#fff', Math.max(2, w * .006), pad + w * .05); }
          if (id === 'vintage') { line('#b58b65', Math.max(13, w * .05), pad); line('#f1ddbf', Math.max(3, w * .009), pad + w * .036); }
          if (id === 'neon') { ctx.shadowColor = '#e95cfd'; ctx.shadowBlur = w * .04; line('#dd89f9', Math.max(5, w * .012), pad); ctx.shadowBlur = 0; }
          if (id === 'pastel') { line('#e8c8ed', Math.max(14, w * .05), pad); line('#ffffff', Math.max(3, w * .008), pad + w * .035); }
          if (id === 'postcard') { ctx.fillStyle = '#fff7ec'; ctx.fillRect(0, h * .82, w, h * .18); ctx.fillStyle = '#a26550'; ctx.font = `${Math.max(12, Math.round(w * .035))}px Georgia`; ctx.fillText('WISH YOU WERE HERE', w * .06, h * .92); line('#fff7ec', Math.max(4, w * .012), pad); }
        }

  } finally { ctx.restore(); }
}
