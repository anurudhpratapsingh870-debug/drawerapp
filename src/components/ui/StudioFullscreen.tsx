import { useEffect, useState } from 'react';
import { Maximize, Minimize } from 'lucide-react';

export function StudioFullscreen() {
  const [active,setActive] = useState(false);
  const [error,setError] = useState(false);
  const [pending,setPending] = useState(false);
  useEffect(()=>{
    function sync(){ setActive(Boolean(document.fullscreenElement)); setError(false) }
    sync();
    document.addEventListener('fullscreenchange',sync);
    return ()=>document.removeEventListener('fullscreenchange',sync);
  },[]);
  if(typeof document==='undefined'||!document.fullscreenEnabled) return null;
  const label = active?'Exit full screen':'Enter full screen';
  return <div className="studio-fullscreen">
    <button type="button" aria-pressed={active} aria-label={label} title={label} className="calque-icon-btn"
      disabled={pending} aria-busy={pending} onClick={async()=>{
        setPending(true);
        try {
          if(document.fullscreenElement) await document.exitFullscreen();
          else await document.documentElement.requestFullscreen();
        } catch {setError(true)}
        finally {setPending(false)}
      }}>
      {active?<Minimize size={16}/>:<Maximize size={16}/>}
    </button>
    {error && <button type="button" className="studio-fullscreen-error" onClick={()=>setError(false)}><span role="alert">Full screen unavailable. Dismiss</span></button>}
  </div>;
}
