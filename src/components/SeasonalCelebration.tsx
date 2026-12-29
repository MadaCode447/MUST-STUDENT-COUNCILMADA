"use client";
import { useEffect, useState } from "react";
const FLAKES = Array.from({ length: 24 }, (_, i) => ({ left: (i * 41 + 7) % 100, delay: -((i * 5) % 16), duration: 12 + ((i * 3) % 10), size: 9 + ((i * 3) % 9) }));
function isChristmasSeason(date: Date) { const month = date.getMonth(); const day = date.getDate(); return (month === 10 && day >= 25) || month === 11 || (month === 0 && day <= 5); }
export function SeasonalCelebration() {
 const [visible,setVisible] = useState(false);
 useEffect(() => { setVisible(isChristmasSeason(new Date())); }, []);
 if (!visible) return null;
 return <>
  <div className="seasonal-food-backdrop" aria-hidden="true"><img src="https://cdn.pixabay.com/photo/2016/12/14/00/15/coconut-1905437_1280.jpg" alt="" /></div>
  <div className="seasonal-hero-greeting" role="status" aria-label="Season's Greetings"><span>🎄</span><span>Season&apos;s Greetings</span><span>🎄</span></div>
  <div className="seasonal-hero-snow" aria-hidden="true">{FLAKES.map((f,i)=><span key={i} style={{left:f.left+"%",animationDelay:f.delay+"s",animationDuration:f.duration+"s",fontSize:f.size+"px"}}>●</span>)}</div>
  <style jsx>{`
   .seasonal-food-backdrop{position:absolute;inset:0;z-index:0;overflow:hidden;background:#182b35}
   .seasonal-food-backdrop:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,rgba(8,27,38,.78),rgba(8,27,38,.48) 58%,rgba(8,27,38,.25)),linear-gradient(0deg,rgba(8,27,38,.25),transparent 65%)}
   .seasonal-food-backdrop img{width:110%;height:100%;max-width:none;object-fit:cover;object-position:center 48%;animation:seasonal-food-pan 22s ease-in-out infinite alternate;will-change:transform}
   .seasonal-hero-greeting{position:absolute;z-index:5;top:1.25rem;left:50%;display:flex;align-items:center;justify-content:center;gap:.7rem;width:max-content;max-width:calc(100% - 2rem);transform:translateX(-50%);color:#ffd21f;font-size:clamp(1.2rem,3vw,2rem);font-weight:850;letter-spacing:-.035em;text-shadow:0 2px 12px rgba(0,0,0,.45);animation:seasonal-greeting-fade 5.5s ease-in-out infinite}
   .seasonal-hero-greeting span{font-size:.9em}
   .seasonal-hero-snow{position:absolute;z-index:4;inset:0 0 auto;height:min(100%,570px);overflow:hidden;pointer-events:none}
   .seasonal-hero-snow span{position:absolute;top:-18px;color:rgba(255,255,255,.78);text-shadow:0 1px 5px rgba(255,255,255,.6);animation:seasonal-fall linear infinite}
   @keyframes seasonal-food-pan{from{transform:translateX(-4%)}to{transform:translateX(4%)}}
   @keyframes seasonal-greeting-fade{0%,100%{opacity:1}50%{opacity:.2}}
   @keyframes seasonal-fall{from{transform:translateY(-12px)}to{transform:translateY(590px)}}
   @media(max-width:640px){.seasonal-hero-greeting{top:1rem;gap:.4rem}}
   @media(prefers-reduced-motion:reduce){.seasonal-food-backdrop img,.seasonal-hero-greeting,.seasonal-hero-snow span{animation:none}.seasonal-hero-greeting{opacity:1}}
  `}</style>
 </>;
}
