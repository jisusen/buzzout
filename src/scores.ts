import {og} from '@opengamehq/sdk'
let connected:Promise<boolean> | undefined
function timeout<T>(task:Promise<T>,ms:number){return new Promise<T|null>(resolve=>{
 const timer=setTimeout(()=>resolve(null),ms)
 task.then(value=>{clearTimeout(timer);resolve(value)},()=>{clearTimeout(timer);resolve(null)})
})}
export function initScores(){connected??=timeout(og.init(),9000).then(env=>!!env?.connected&&env.capabilities.includes('leaderboards'))}
export async function submitTime(ms:number,market=false):Promise<string>{
 if(!Number.isInteger(ms)||ms<5000||ms>600000)return 'Invalid time'
 if(!await connected)return 'Leaderboard unavailable'
 const board=og.leaderboard(market?'pasar_senja':'kebun_rush')
 const saved=await timeout(board.submit(ms),8000)
 if(!saved?.ok||saved.value.state!=='ok')return 'Score not saved'
 const mine=await timeout(board.me(),5000)
 return mine?.ok&&mine.value?`World rank #${mine.value.rank}`:'Score saved'
}