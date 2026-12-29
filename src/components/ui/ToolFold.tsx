import { useState } from 'react';
import { ChevronDown, ChevronUp, PencilRuler } from 'lucide-react';

export function ToolFold({label,onFold}:{label:string;onFold?:()=>void}) {
  const [open,setOpen] = useState(true);
  const action = (open?'Collapse ':'Expand ')+label;
  return <button className="tool-fold" type="button" aria-label={action} title={action} aria-expanded={open}
    onClick={()=>{if(open)onFold?.();setOpen(!open)}}>
    {open?<ChevronUp size={15}/>:<><PencilRuler size={17}/><ChevronDown size={11}/></>}
  </button>;
}
