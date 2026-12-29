import type { SubAppId } from '../../types/excalidraw';

export const editions = {
  sketch: ['trace','Sketch a first idea, compare layouts, and turn a loose line into a wireframe.', 'Draw freely|Try layouts|Add notes','Pick up a pen|Sketch the big shapes before you worry about alignment.|Compare screens|Put mobile and desktop ideas side by side on the same canvas.|Share feedback|Leave comments beside the part of the sketch you want to discuss.', 'Make a|first mark.', '30% 52%','76% 48%','48% 31%'],
  workshop: ['huddle','Collect ideas, run a workshop, and vote together on what to try next.', 'Brainstorm|Group ideas|Cast votes','Gather ideas|Collect suggestions on individual sticky notes in a shared room.|Find themes|Group related notes and give each cluster a clear heading.|Choose together|Run a timed round of dot voting to narrow the field.', 'Bring ideas|together.', '20% 53%','49% 51%','82% 48%'],
  architect: ['schema','Map services, databases, and the decisions behind your architecture.', 'Map systems|Link data|Review changes','Start with a service|Model an API and the systems that depend on it.|Connect the data|Describe tables and relationships with SQL or diagram code.|Document decisions|Write the proposal alongside the architecture it explains.', 'Map the|system.', '50% 25%','20% 62%','78% 75%'],
  plan: ['plan','Turn a project into a timeline with clear tasks, milestones, and dependencies.', 'List tasks|Set dates|Track delivery','Break down the work|Give each deliverable a task and group tasks by phase.|Plan the timeline|Place work on the calendar and connect tasks that depend on each other.|Track the launch|Switch from the timeline to a board to review what is still in progress.', 'Plan the|next step.', '16% 52%','48% 47%','82% 75%'],
  frame: ['frame','Design responsive interfaces, connect prototypes, and inspect components.', 'Build layouts|Prototype|Inspect','Arrange the layers|Build responsive artboards from components and reusable styles.|Connect screens|Link interactions and preview the path through your design.|Prepare for handoff|Inspect dimensions and styling and export React and Tailwind code.', 'Shape the|interface.', '13% 43%','52% 52%','92% 42%'],
  flow: ['flow','Chart a process, follow each decision, and see where work slows down.', 'Start here|Trace paths|Test timing','Set the starting point|Define what triggers the process and who owns each step.|Follow each branch|Connect decisions and outcomes across swimlanes.|Check for delays|Simulate cycle times to find steps that slow down the whole process.', 'Follow the|flow.', '13% 52%','52% 36%','82% 67%'],
  atlas: ['atlas','Branch out from one thought into a mind map, outline, or decision tree.', 'Start small|Branch out|Organize','Choose a central idea|Start with one topic and use the keyboard to add the next thought.|Build the branches|Group connected ideas and move entire branches when your thinking changes.|Read as an outline|Switch to an outline and add Markdown notes to capture the details.', 'Grow an|idea.', '50% 18%','22% 53%','78% 76%'],
  deck: ['deck','Build presentations around live boards and zoom into the details as you speak.', 'Arrange slides|Set the scene|Present live','Sequence the story|Arrange your slides around the points you want the audience to remember.|Bring in a board|Embed a Calque canvas so the audience can explore the work itself.|Guide the room|Use presenter notes and live polls to keep the discussion moving.', 'Tell your|story.', '12% 48%','60% 45%','47% 88%'],
} satisfies Record<SubAppId,string[]>;

export function prepareEdition(root:ShadowRoot, id:SubAppId, asset:(s:string)=>string, launch:()=>void) {
  const [slug,copy,steps,details,ending,...focus]=editions[id];
  const name=slug[0].toUpperCase()+slug.slice(1);
  const get=(selector:string)=>root.querySelector<HTMLElement>(selector)!;
  const art=asset('assets/art-'+slug+'.webp');
  const screen=asset('assets/studio-'+slug+'.jpg');
  get('.page').dataset.edition=slug;
  get('h1 em').textContent=name;
  get('.headline p').textContent=copy;
  get('nav a').textContent='Features';
  get('nav a').setAttribute('href','#features');
  get('.story').id='features';
  for(const el of root.querySelectorAll<HTMLImageElement>('.bloom img,.faq-heading img,.finale img')) el.src=art;
  const primary=get('.actions a');
  primary.removeAttribute('href');
  const button=document.createElement('button');
  button.className='pill';
  button.textContent='Open '+name+' ↗';
  button.onclick=launch;
  primary.replaceWith(button);
  get('.watch').lastChild!.textContent='Preview';
  get('.filmbar span').innerHTML='<svg aria-hidden="true"><use href="#icon-'+slug+'"/></svg>'+name;
  const expand=get('.filmbar button');
  expand.dataset.open=slug;
  expand.firstChild!.textContent='Full preview ';
  get('.filmbar:last-child > span').textContent='Interface concept';
  const notes=details.split('|');
  get('#faq-title').textContent='Inside '+name;
  const list=get('#faq details').parentElement!;
  list.replaceChildren();
  steps.split('|').forEach((step,i)=>{
    const slide=get('.slides article:nth-child('+(i+1)+')');
    slide.innerHTML='<h2>'+step.split(' ')[0]+'<br><em>'+step.split(' ').slice(1).join(' ')+'</em></h2><div class="detail-shot"><img alt="" src="'+screen+'"></div>';
    slide.style.setProperty('--focus',focus[i]);
    slide.querySelector('img')!.style.transformOrigin=focus[i];
    const item=document.createElement('details');
    item.innerHTML='<summary>'+notes[2*i]+'</summary><p>'+notes[2*i+1]+'</p>';
    list.append(item);
  });
  get('nav a:last-child').textContent='Guide';
  get('#directory a:last-child').textContent='Guide';
  get('.finale h2').innerHTML=ending.replace('|','<em>')+'</em>';
  const tools=get('#sketch');
  tools.id='tools';
  tools.setAttribute('href','/'+slug+'?tools=1');
  tools.firstChild!.textContent='Templates & tools ';
  get('.workspace-copy .text-link').insertAdjacentHTML('afterend','<a class="text-link more-tools" href="/'+slug+'?tools=1">Templates & tools ↗</a>');
}


