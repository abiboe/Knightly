// Only plain, immutable values cross the boundary between screens and effects.
// Engine handles, timers and DOM nodes never enter snapshots.
export function createStore(){
 const subscriptions=new Map(),actions=new Map()
 let state=Object.freeze({})
 function freeze(value){
  if(!value||typeof value!=='object'||Object.isFrozen(value))return value
  for(const item of Object.values(value))freeze(item)
  return Object.freeze(value)
 }
 function dispatch(type,change){
  const previous=state[type]
  const model=typeof change==='function'?change(previous):change
  if(previous===model)return previous
  const next=freeze(model)
  state=Object.freeze({...state,[type]:next})
  for(const fn of subscriptions.get(type)||[])fn(next,previous)
  return next
 }
 function subscribe(type,fn){
  if(!subscriptions.has(type))subscriptions.set(type,new Set())
  subscriptions.get(type).add(fn)
  return ()=>subscriptions.get(type).delete(fn)
 }
 function on(action,fn){
  if(actions.has(action))throw Error('Duplicate action '+action)
  actions.set(action,fn)
  return ()=>actions.delete(action)
 }
 function send(action,...args){
  if(!actions.has(action))throw Error('Unknown action '+action)
  return actions.get(action)(...args)
 }
 return {dispatch,subscribe,on,send,getState:()=>state}
}
