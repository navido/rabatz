// Styles as a string: base, menu, match and the screen that connects two phones. The other screens are in css-screens.js.
// Acid = "go on here", violet = frames, green and pink = benefit and drawback. Cut corners instead of round ones.
export const CSS = `
#ui{--panel:rgba(10,8,24,.88);--acid:#c6ff2e;--hot:#ff2e7e;--violet:#8b5cff;--sl:max(12px,env(safe-area-inset-left,0px));--sr:max(12px,env(safe-area-inset-right,0px));--st:max(8px,env(safe-area-inset-top,0px));--sb:max(12px,env(safe-area-inset-bottom,0px));--loud:"Arial Black",Impact,system-ui,sans-serif;--cut:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px);
color:#e9e6ff;font:700 clamp(14px,3.9vmin,20px)/1.3 ui-monospace,"SF Mono",Menlo,Consolas,"DejaVu Sans Mono",monospace}
h1,h2,h3,p,ul,ol,button,input{margin:0}#ui *{box-sizing:border-box}#ui [hidden]{display:none!important}
#ui button{font:inherit;color:inherit;border:0;cursor:pointer;touch-action:manipulation;pointer-events:auto;min-width:48px;min-height:46px;background:#231b4a;padding:.4em .9em;clip-path:var(--cut);text-transform:uppercase;letter-spacing:.03em}
#ui button:active{filter:brightness(1.3);transform:scale(.97)}#ui .ic{display:block;width:1.4em;height:1.4em;flex:none}#ui .screen:focus,#ui [data-screen]:focus{outline:none}#ui em,#ui i{font-style:normal}
#ui button:disabled{cursor:default;filter:none;transform:none}#ui .icon{padding:0;width:48px;height:48px;display:grid;place-items:center;flex:none}#ui .icon .ic{width:24px;height:24px}
#ui .main{width:100%;min-height:58px;font:900 1.35em/1 var(--loud);letter-spacing:-.01em;display:flex;align-items:center;justify-content:center;gap:.4em}#ui button:focus-visible{box-shadow:inset 0 0 0 3px #fff}
#ui .go{background:var(--acid);color:#0b0a14;font-weight:900}
.screen{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.8em;padding:calc(var(--st) + 6px) var(--sr) var(--sb) var(--sl)}
.menu{justify-content:flex-end;background:linear-gradient(rgba(8,6,20,.55),transparent 38%,rgba(8,6,20,.92) 72%)}
.logo{position:absolute;top:calc(var(--st) + 9vh);left:0;right:0;text-align:center;font:900 min(21vw,130px)/.9 var(--loud);letter-spacing:-.05em;text-transform:uppercase;color:#fff;transform:skewX(-9deg);text-shadow:.035em .035em 0 var(--hot),-.03em -.02em 0 var(--violet),0 0 .35em rgba(255,46,126,.75)}
.logo small{display:block;font:700 min(3.4vw,18px)/1.4 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;color:var(--acid);text-shadow:0 0 8px #000;text-transform:none;margin-top:.9em}
.row{display:flex;gap:.6em;flex-wrap:wrap;align-items:center;justify-content:center}
.modes{display:flex;flex-direction:column;gap:.6em;width:min(100%,400px)}#ui .modes button{display:flex;align-items:center;text-align:left;gap:.7em;padding:.5em .9em;min-height:66px;position:relative;overflow:hidden}#ui .modes .go{min-height:84px}
.modes button>span:first-child{flex:1;min-width:0}.modes b{display:block;font:900 1.45em/1.05 var(--loud);letter-spacing:-.02em}.modes small{display:block;font-size:.78em;font-weight:600;opacity:.85;text-transform:none;letter-spacing:0;margin-top:.2em}
.modes .tally b{display:inline;font-size:1.1em}.modes .go::after{content:"";position:absolute;top:0;right:0;bottom:0;left:0 auto 0 0;width:34%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:translateX(-120%);animation:sheen 4.5s 1s infinite}@keyframes sheen{0%,70%{transform:translateX(-120%)}100%{transform:translateX(420%)}}
.tally{display:inline-flex;align-items:center;gap:.35em;font-weight:900;white-space:nowrap}
.seg{display:flex;background:var(--panel);clip-path:var(--cut);padding:2px;gap:3px}#ui .seg button{background:none;min-height:44px;padding:.2em .75em}#ui .seg button[aria-checked=true]{background:#7346f0;color:#fff}
.corner{position:absolute;top:var(--st);right:var(--sr);display:flex;gap:8px}.corner .seg{height:48px}.version{font-size:12px;opacity:.7}
.over{background:rgba(6,4,16,.66)}
.card{pointer-events:auto;background:var(--panel);border:2px solid var(--violet);clip-path:polygon(18px 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%,0 18px);padding:1.2em 1.2em;width:min(30em,94vw);max-height:92vh;overflow:auto;touch-action:pan-y;display:flex;flex-direction:column;gap:.8em;align-items:center;text-align:center}.card>.roll{width:100%;min-height:0}
.card h2{font:900 1.8em/1 var(--loud);text-transform:uppercase;color:var(--acid)}.card ul{list-style:none;padding:0;text-align:left;display:grid;gap:.55em;font-size:.88em;font-weight:600}.card li{border-left:3px solid var(--hot);padding-left:.7em}
.big{font:900 3.6em/1 var(--loud)}.stats{display:grid;grid-template-columns:auto auto auto;gap:.15em 1.2em}
.bar{position:absolute;top:var(--st);left:50%;transform:translateX(-50%);display:flex;align-items:stretch;background:var(--panel);clip-path:var(--cut);font-weight:900;line-height:1}
.bar>div{padding:.4em .5em;display:flex;align-items:center;justify-content:center}.bar .tm{background:var(--c);color:var(--ink);font-size:.8em}.bar .n{font-size:1.5em;min-width:1.4em}.bar .ck{min-width:3.4em}.bar .ck.late{color:var(--hot)}
.volt{position:absolute;top:calc(var(--st) + 50px);width:min(34vw,170px);height:16px;background:var(--panel);overflow:hidden;border:2px solid var(--c)}
.volt i{display:block;height:100%;width:100%;transform-origin:0 0;transform:scaleX(0);background:repeating-linear-gradient(90deg,var(--c) 0 7px,transparent 7px 9px)}.volt b{position:absolute;top:0;right:0;bottom:0;left:0;font-size:11px;line-height:12px;text-align:center;letter-spacing:.2em;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000}
.volt.l{right:calc(50% + 6px)}.volt.r{left:calc(50% + 6px)}.volt.r i{transform-origin:100% 0}.volt.on{animation:glow .5s infinite alternate}@keyframes glow{to{box-shadow:0 0 14px 3px var(--c)}}
/* running power-ups: a sign in a ring that gets shorter. A dashed frame and pink mean: this hurts the crew */
.fx{position:absolute;top:calc(var(--st) + 71px);display:flex;gap:2px}.fx.l{right:calc(50% + 19px);flex-direction:row-reverse}.fx.r{left:calc(50% + 19px)}.fx.c{left:50%;transform:translateX(-50%)}
.tick{position:relative;width:32px;height:32px;color:#fff;background:var(--panel);border-radius:50%}.tick svg:first-child{position:absolute;top:0;right:0;bottom:0;left:0;transform:rotate(-90deg)}.tick circle{fill:none;stroke-width:4;stroke:var(--c,#fff)}.tick .bed{opacity:.22}#ui .tick .ic{position:absolute;left:7px;top:7px;width:18px;height:18px}
.tick.bad{color:#ff8fb8;background:#3a0a20}.tick.bad circle{stroke:#ff5c98}.tick.bad .bed{opacity:.8;stroke-width:2;stroke-dasharray:5 5}.tick.last{animation:blink .7s infinite alternate}@keyframes blink{to{opacity:.35}}
.alarms{position:absolute;left:50%;transform:translateX(-50%);top:calc(var(--st) + 107px);display:flex;gap:5px}.alarm{display:flex;align-items:center;gap:.35em;height:32px;padding:0 .7em;background:#ffc53a;color:#161004;font-size:13px;font-weight:900;text-transform:uppercase;white-space:nowrap;clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px)}
#ui .alarm .ic{width:20px;height:20px}.alarm b{font-size:18px;min-width:.7em;text-align:center}.alarm.on{background:#ff2e2e;color:#fff}.alarm.soon{background:#fff;color:#c4001d}.alarm.quiet{background:var(--panel);color:#e9e6ff;padding:0 .5em}.alarm.quiet em{display:none}.alarm.warn{animation:nudge .5s ease-out}@keyframes nudge{from{transform:translateY(-8px) scale(1.25)}}
.radar{position:absolute;left:var(--sl);top:calc(var(--st) + 76px);width:60px;height:108px}
#ui .pause{position:absolute;top:calc(var(--st) + 74px);right:var(--sr);padding:0;width:48px;height:48px;display:grid;place-items:center;opacity:.85}
.msg{position:absolute;left:0;right:0;top:27%;text-align:center;font:900 min(14vw,84px)/1 var(--loud);letter-spacing:-.03em;transform:skewX(-9deg);color:#fff;text-shadow:.04em .04em 0 var(--hot),-.03em -.02em 0 var(--violet),0 0 .3em #000}
.msg small{display:block;font-size:.4em;letter-spacing:0;margin-top:.25em}.msg.small{font-size:min(9vw,48px);top:25%}.msg.alert{color:#ffc53a;text-shadow:.04em .04em 0 #000,0 0 .3em #000}.msg.pop{animation:pop .2s ease-out}@keyframes pop{from{transform:skewX(-9deg) scale(1.7);opacity:0}}
.pad-layer{position:absolute;top:0;right:0;bottom:0;left:0;pointer-events:auto;touch-action:none}
.stick{position:absolute;left:0;top:0;width:0;height:0;opacity:0;pointer-events:none}.stick.on{opacity:1}.stick::before{content:"";position:absolute;left:-54px;top:-54px;width:108px;height:108px;border-radius:50%;background:rgba(10,8,24,.35);border:2px solid var(--c)}
.stick i{position:absolute;left:-25px;top:-25px;width:50px;height:50px;border-radius:50%;background:var(--c);box-shadow:0 0 16px var(--c)}
#ui .act{position:absolute;width:88px;height:88px;padding:0;font-size:13px;font-weight:900;letter-spacing:0;touch-action:none;opacity:.9;clip-path:polygon(28% 0,72% 0,100% 28%,100% 72%,72% 100%,28% 100%,0 72%,0 28%)}
#ui .act.b{right:var(--sr);bottom:calc(var(--sb) + 86px);background:var(--c);color:var(--ink)}#ui .act.a{right:calc(var(--sr) + 74px);bottom:calc(var(--sb) + 14px);background:#2b2160}#ui .act.c{right:calc(var(--sr) + 92px);bottom:calc(var(--sb) + 108px);width:72px;height:72px;min-width:0;font-size:12px;background:#0f5a55;color:#d6fff7}#ui .act.c.tired{opacity:.4}
#ui .act.on{filter:brightness(1.35);transform:scale(.93)}
@media (min-width:700px) and (min-height:700px){#ui .act{width:112px;height:112px;font-size:16px}#ui .act.a{right:calc(var(--sr) + 98px)}#ui .act.b{bottom:calc(var(--sb) + 106px)}#ui .act.c{right:calc(var(--sr) + 120px);bottom:calc(var(--sb) + 134px);width:92px;height:92px;font-size:14px}.radar{width:90px;height:162px}}
.link .pic{width:min(78vw,46vh);aspect-ratio:1;background:#000;flex:none}.link .pic svg,.link video{width:100%;height:100%;display:block;object-fit:cover}
.link .side{width:100%;display:flex;flex-direction:column;gap:.7em;align-items:center}.link p{font-size:.92em}
#ui input{width:100%;height:42px;border:2px solid var(--violet);padding:0 .8em;font:600 16px ui-monospace,Menlo,monospace;background:#0b0a14;color:#fff;-webkit-user-select:text;user-select:text;pointer-events:auto;border-radius:0}
p.warn{color:#ff7aa8}.warn:empty{display:none}
.turn{display:none;position:absolute;top:0;right:0;bottom:0;left:0;background:#0a0816;align-items:center;justify-content:center;font-size:1.4em;pointer-events:auto;z-index:9}
@media (orientation:landscape) and (max-height:500px){.turn{display:flex}}
@media (max-height:640px){.msg,.msg.small{top:34%}}@media (max-width:350px){.tick{transform:scale(.8);margin:0 -4px}}
@media (prefers-reduced-motion:reduce){#ui *,#ui *::before,#ui *::after{animation:none!important;transition:none!important}}
`;
