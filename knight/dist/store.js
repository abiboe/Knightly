// Immutable screen snapshots. Engine handles, chess instances and DOM nodes
// stay outside the state tree and are owned by their respective controllers.
export function createStore(){
 const subscribers=new Map()
 let state=Object.freeze({})
 function dispatch(type,model){
  const next=Object.freeze({...model})
  state=Object.freeze({...state,[type]:next})
  for(const fn of subscribers.get(type)||[])fn(next)
 }
 function subscribe(type,fn){
  if(!subscribers.has(type))subscribers.set(type,new Set())
  subscribers.get(type).add(fn)
  return ()=>subscribers.get(type)?.delete(fn)
 }
 return {dispatch,subscribe,getState:()=>state}
}
