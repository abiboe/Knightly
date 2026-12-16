import {chessRequest} from './rules.js'
self.onmessage=({data})=>{
 const {id}=data
 try{self.postMessage({id,result:chessRequest(data)})}
 catch(error){self.postMessage({id,error:error.message})}
}
