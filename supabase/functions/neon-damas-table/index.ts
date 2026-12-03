
import {createClient} from "npm:@supabase/supabase-js@2.49.4";
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"apikey,authorization,content-type,x-client-info","Content-Type":"application/json"};
const names=["João","Maria","Pedro","Ana","Lucas","Julia","Rafael","Clara","Bruno","Sofia"];
const bot=()=>({name:names[Math.floor(Math.random()*names.length)]+" (BOT)",bot:true,avatar:Math.floor(Math.random()*8)});
const board=()=>Array.from({length:64},(_,i)=>((i%8+(i>>3))%2===1)?(i<24?-1:i>=40?1:0):0);
const empty=()=>({players:[null,null],board:board(),score:[0,0],status:"waiting",turn:0,forced:null,last:null,winner:null,ready:0,quiet:0,chat:[]});
const inside=(r:number,c:number)=>r>=0&&r<8&&c>=0&&c<8;
function moves(b:number[],i:number,capture:boolean){const p=b[i],r=i>>3,c=i%8,out:any[]=[];if(!p)return out;
for(const dr of [-1,1])for(const dc of [-1,1]){if(!capture&&Math.abs(p)===1&&dr!==-Math.sign(p))continue;let rr=r+dr,cc=c+dc,enemy=-1;
while(inside(rr,cc)){const j=rr*8+cc,v=b[j];if(v){if(!capture||v*p>0||enemy>=0)break;enemy=j;}else if(capture?enemy>=0:true)out.push({from:i,to:j,enemy});
if(Math.abs(p)===1&&(!capture||enemy>=0&&v===0))break;
if(Math.abs(p)===1&&capture&&enemy<0)break;
rr+=dr;cc+=dc;}}return out;}
function legal(s:any){const color=s.turn===0?1:-1;const ix=s.board.map((v:number,i:number)=>v*color>0?i:-1).filter((i:number)=>i>=0);const caps=ix.filter((i:number)=>s.forced===null||s.forced===i).flatMap((i:number)=>moves(s.board,i,true));return caps.length||s.forced!==null?caps:ix.flatMap((i:number)=>moves(s.board,i,false));}
function finish(s:any,w:number|null){s.status="finished";s.winner=w;if(w!==null)s.score[w]++;s.forced=null;}
function play(s:any,m:any){let p=s.board[m.from];s.board[m.from]=0;s.board[m.to]=p;if(m.enemy>=0)s.board[m.enemy]=0;s.last={type:"move",from:m.from,to:m.to};s.quiet=m.enemy>=0?0:s.quiet+1;
if(m.enemy>=0&&moves(s.board,m.to,true).length){s.forced=m.to;s.ready=Date.now()+(s.players[s.turn]?.bot?3000:650);s.turnDeadline=s.ready+10000;return;}
if(Math.abs(p)===1&&(p>0?m.to<8:m.to>=56)){s.board[m.to]=p*2;s.quiet=0;}s.forced=null;s.turn=1-s.turn;s.ready=Date.now()+(s.players[s.turn]?.bot?3000:650);s.turnDeadline=s.ready+10000;if(!legal(s).length)finish(s,1-s.turn);else if(s.quiet>=80)finish(s,null);}
function start(s:any){s.players=s.players.map((p:any)=>p||bot());s.board=board();s.status="playing";s.turn=0;s.forced=null;s.last=null;s.winner=null;s.quiet=0;s.ready=Date.now()+(s.players[s.turn]?.bot?3000:650);s.turnDeadline=s.ready+10000;}
function clean(s:any,now:number){for(let i=0;i<2;i++){const p=s.players[i];if(p&&!p.bot&&now-p.seen>120000)s.players[i]=s.status==="playing"?bot():null;}if(!s.players.some((p:any)=>p&&!p.bot))return empty();return s;}
function view(s:any,token:string){const seat=s.players.findIndex((p:any)=>p?.token===token);return {...s,seat,players:s.players.map((p:any)=>p?{name:p.name,bot:p.bot,avatar:p.avatar}:null),legal:seat===s.turn&&s.status==="playing"?legal(s).map(({from,to}:any)=>({from,to})):[]};}
Deno.serve(async(req)=>{const send=(v:any,status=200)=>new Response(JSON.stringify(v),{status,headers:cors});if(req.method==="OPTIONS")return new Response(null,{headers:cors});try{const a=await req.json(),token=String(a.token||"");if(!/^[a-f0-9]{64}$/.test(token))return send({error:"Sessão inválida"},400);
for(let retry=0;retry<8;retry++){const {data:r,error}=await db.from("neon_damas_table_v2").select("*").eq("id",1).single();if(error)throw error;const now=Date.now();let s=clean(r.state.players?r.state:empty(),now);let seat=s.players.findIndex((p:any)=>p?.token===token);
if(a.action==="sit"||a.action==="state"&&seat<0){if(seat<0){seat=s.players.findIndex((p:any)=>!p||p.bot);if(seat<0)return send(view(s,token));s.players[seat]={name:String(a.name||"Jogador").trim().slice(0,24)||"Jogador",token,seen:now,bot:false};}}
if(s.status==="playing"&&!s.turnDeadline)s.turnDeadline=Math.max(now,s.ready||0)+10000;if(seat>=0){s.players[seat].seen=now;
switch(a.action){case "sit":case "state":break;case "leave":s.players[seat]=s.status==="playing"?bot():null;s=clean(s,now);break;case "start":if(s.status==="waiting"||s.status==="finished")start(s);break;case "rename":s.players[seat].name=String(a.name||"Jogador").trim().slice(0,24)||"Jogador";break;case "move":if(s.status!=="playing"||s.turn!==seat)return send({error:"Não é sua vez"},409);if(now>=s.turnDeadline)break;{const m=legal(s).find((m:any)=>m.from===a.from&&m.to===a.to);if(!m)return send({error:"Jogada inválida"},400);play(s,m);}break;case "chat":{const msg=String(a.msg||"").trim().slice(0,180);if(msg){s.chat.push({name:s.players[seat].name,msg});s.chat=s.chat.slice(-40);}}break;default:return send({error:"Ação inválida"},400);}}
if(s.status==="playing"&&(s.players[s.turn]?.bot?now>=s.ready:now>=s.turnDeadline)){const m=legal(s);if(m.length){m.sort((a:any,b:any)=>(b.enemy>=0?10:0)-(a.enemy>=0?10:0)+Math.random()-.5);play(s,m[0]);}else finish(s,1-s.turn);}
const {data:w,error:e}=await db.from("neon_damas_table_v2").update({state:s,rev:Number(r.rev)+1}).eq("id",1).eq("rev",r.rev).select("id");if(e)throw e;if(w?.length)return send(view(s,token));}return send({error:"Mesa ocupada, tente novamente"},409);}catch(e){console.error(e);return send({error:"Falha de conexão"},500);}});
