const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type,apikey,authorization","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json","Cache-Control":"no-store"};
const answer=(v:any,status=200)=>new Response(JSON.stringify(v),{status,headers:cors});
const fail=(m:string)=>{throw new Error(m)};
const url=Deno.env.get("SUPABASE_URL")+"/rest/v1/neon_domino_rooms";
const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
async function db(q:string,method="GET",body?:any){const r=await fetch(url+q,{method,headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation"},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok){console.error("database",r.status);throw new Error("Banco temporariamente indisponível.")}return await r.json()}
type Tile=number[];
function shuffle<T>(a:T[]){for(let i=a.length-1;i>0;i--){const j=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a}
const pip=(h:Tile[])=>h.reduce((s,t)=>s+t[0]+t[1],0);
const team=(s:any,i:number)=>s.size===4?i%2:i;
function start(s:any){const deck:Tile[]=[];for(let a=0;a<=6;a++)for(let b=a;b<=6;b++)deck.push([a,b]);shuffle(deck);s.hands=s.players.map(()=>deck.splice(0,7));s.stock=deck;s.chain=[];s.pass=0;s.status="playing";s.result="";s.round++;s.turn=0;let best=-1;for(let i=0;i<s.size;i++)for(const t of s.hands[i]){const n=t[0]===t[1]?100+t[0]:t[0]+t[1];if(n>best){best=n;s.turn=i}}s.last=s.players[s.turn].name+" começa a rodada."}
function valid(s:any,t:Tile){return !s.chain.length||t.includes(s.chain[0][0])||t.includes(s.chain.at(-1)[1])}
function finish(s:any,winner:number|null,why:string){s.status="finished";if(winner!==null)s.score[winner]++;s.result=winner===null?"Empate!":(s.size===4?"Dupla "+(winner+1):s.players[winner].name)+" venceu!";s.last=why}
function next(s:any){s.turn=(s.turn+1)%s.size}
function view(id:string,s:any,seat:number){return {id,seat,size:s.size,duo:!!s.duo,players:s.players.map((p:any,i:number)=>({name:p.name,count:s.hands?.[i]?.length||0})),hand:s.hands?.[seat]||[],stock:s.stock?.length||0,chain:s.chain||[],turn:s.turn,score:s.score,round:s.round,status:s.status,result:s.result,last:s.last,chat:s.chat}}
Deno.serve(async(req)=>{if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});if(req.method!=="POST")return answer({error:"Método inválido"},405);try{
 if(Number(req.headers.get("content-length")||0)>8192)return answer({error:"Pedido muito grande"},413);
 const b=await req.json();const token=String(b.token||"");if(!/^[a-f0-9]{64}$/.test(token))return answer({error:"Identificação inválida"},401);
 const name=String(b.name||"").trim().slice(0,24);const act=b.action;
 if(act==="create"){if(!name)fail("Digite seu nome.");if(![2,4].includes(b.size))fail("Escolha 2 ou 4 jogadores.");const id=crypto.randomUUID();const s={duo:b.size===4&&b.duo===true,size:b.size,players:[{name,token}],hands:[],stock:[],chain:[],turn:0,score:[0,0],round:0,status:"waiting",result:"",last:"Aguardando amigos.",chat:[]};await db("","POST",{id,state:s});return answer(view(id,s,0))}
 const id=String(b.id||"");if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(id))fail("Convite inválido.");
 for(let attempt=0;attempt<4;attempt++){const rows=await db("?id=eq."+id+"&select=state,version");if(!rows.length)fail("Sala não encontrada.");const row=rows[0],s=row.state;let seat=s.players.findIndex((p:any)=>p.token===token);
 if(act==="join"&&seat<0){if(!name)fail("Digite seu nome.");if(s.status!=="waiting"||s.players.length>=s.size)fail("Mesa cheia ou já iniciada.");seat=s.players.length;if(s.duo){s.players.push({name:"🤖 Robô 1",bot:true},{name,token},{name:"🤖 Robô 2",bot:true});seat=2;}else s.players.push({name,token});if(s.players.length===s.size)start(s)}
 else {if(seat<0)return answer({error:"Entre na mesa primeiro."},403);if(act==="state"||act==="join"){if(!s.duo||s.status!=="playing"||!s.players[s.turn].bot)return answer(view(id,s,seat)); bot(s);}
 else if(act==="chat"){const msg=String(b.msg||"").trim().slice(0,160);if(!msg)fail("Mensagem vazia.");s.chat.push({name:s.players[seat].name,msg});s.chat=s.chat.slice(-40)}
 else if(act==="next"){if(seat!==0||s.status!=="finished")fail("Somente o anfitrião pode iniciar outra rodada.");start(s)}
 else {if(s.status!=="playing"||s.turn!==seat)fail("Aguarde sua vez.");const h=s.hands[seat];
 if(act==="play"){const t=b.tile;if(!Array.isArray(t)||t.length!==2||!t.every(Number.isInteger))fail("Peça inválida.");const ix=h.findIndex((x:Tile)=>x[0]===t[0]&&x[1]===t[1]);if(ix<0)fail("Peça não pertence à sua mão.");const x=h[ix];if(!s.chain.length)s.chain.push(x);else if(b.side==="left"){const end=s.chain[0][0];if(!x.includes(end))fail("Essa peça não encaixa à esquerda.");s.chain.unshift(x[1]===end?x:[x[1],x[0]])}else if(b.side==="right"){const end=s.chain.at(-1)[1];if(!x.includes(end))fail("Essa peça não encaixa à direita.");s.chain.push(x[0]===end?x:[x[1],x[0]])}else fail("Escolha uma ponta.");h.splice(ix,1);s.pass=0;s.last=nameSafe(s,seat)+" jogou "+x.join("-");if(!h.length)finish(s,team(s,seat),s.last+" e bateu!");else next(s)}
 else if(act==="draw"){if(h.some((t:Tile)=>valid(s,t)))fail("Você tem uma peça que encaixa.");if(!s.stock.length)fail("Não há peças para comprar.");h.push(s.stock.pop());s.last=nameSafe(s,seat)+" comprou uma peça."}
 else if(act==="pass"){if(h.some((t:Tile)=>valid(s,t))||s.stock.length)fail("Ainda é possível jogar ou comprar.");s.pass++;s.last=nameSafe(s,seat)+" passou.";if(s.pass===s.size){const totals=[0,0];s.hands.forEach((hand:Tile[],i:number)=>totals[team(s,i)]+=pip(hand));finish(s,totals[0]===totals[1]?null:totals[0]<totals[1]?0:1,"Mesa fechada: "+totals.join(" × ")+" pontos nas mãos.")}else next(s)}
 else fail("Ação inválida.")}}
 const saved=await db("?id=eq."+id+"&version=eq."+row.version,"PATCH",{state:s,version:Number(row.version)+1,updated_at:new Date().toISOString()});if(saved.length)return answer(view(id,s,seat))}
 return answer({error:"Mesa atualizada. Tente novamente."},409)
 }catch(e){return answer({error:e instanceof Error?e.message:"Erro inesperado"},400)}});
function nameSafe(s:any,i:number){return s.players[i].name}

function bot(s:any){const i=s.turn,h=s.hands[i];const moves=h.flatMap((t:Tile,k:number)=>["left","right"].filter(side=>!s.chain.length||t.includes(side==="left"?s.chain[0][0]:s.chain.at(-1)[1])).map(side=>({t,k,side})));moves.sort((a:any,b:any)=>pip([b.t])-pip([a.t]));if(moves.length){const {t,k,side}=moves[0];if(!s.chain.length)s.chain.push(t);else if(side==="left"){const n=s.chain[0][0];s.chain.unshift(t[1]===n?t:[t[1],t[0]])}else{const n=s.chain.at(-1)[1];s.chain.push(t[0]===n?t:[t[1],t[0]])}h.splice(k,1);s.pass=0;s.last=s.players[i].name+" jogou "+t.join("-");if(!h.length)finish(s,team(s,i),s.last+" e bateu!");else next(s)}else{s.pass++;s.last=s.players[i].name+" passou.";if(s.pass===s.size){const totals=[0,0];s.hands.forEach((hand:Tile[],j:number)=>totals[team(s,j)]+=pip(hand));finish(s,totals[0]===totals[1]?null:totals[0]<totals[1]?0:1,"Mesa fechada.")}else next(s)}}
