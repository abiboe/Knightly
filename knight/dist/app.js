import {Chess} from './chess.js'
import {createRepository} from './repository.js'
import {createStore} from './store.js'
import {createChessClient} from './chess-client.js'
import {setupPractice} from './practice.js'
import {setupReviews} from './reviews.js'
import {setupLibrary} from './library.js'
import {createHistory} from './history.js'
import {createSession} from './session.js'
import {mountLibrary} from './library-view.js'
import {mountPractice} from './practice-view.js'
import {mountPositionEditor} from './position-editor.js'
import {mountReview} from './review-view.js'
import {mountSettings} from './settings-view.js'
import {setupSharing} from './sharing.js'
import {setupComparison} from './comparison.js'

const store=createStore()
const repository=createRepository()
const rules=createChessClient()
const {remember,recall}=repository
store.dispatch('screen','library')
store.dispatch('preferences',{glide:recall('glide'),sounds:recall('sounds'),bestArrow:recall('bestArrow'),speed:75})
store.on('preference',(key,value)=>{
 store.dispatch('preferences',prior=>({...prior,[key]:value}))
 if(key!=='speed')remember(key,value)
})
store.on('export',()=>{
 const json=repository.backup()
 if(window.KnightlyNative)window.KnightlyNative.exportBackup(json)
 else return json
})
store.on('readBackup',repository.readBackup)
store.on('moveFeedback',capture=>{
 if(!document.hidden)window.KnightlyNative?.haptic?.(capture)
})
const ui=mountSettings(store)
setupSharing(store)
const libraryView=mountLibrary({...ui,store})
const boardView=mountReview({...ui,store})
store.on('stopReplay',boardView.stop)
mountPractice({...ui,...boardView,Chess,store})
mountPositionEditor({store,$:ui.$})

const recentScores=new Map()
const reviews=setupReviews({Chess,...repository,lookup:key=>recentScores.get(key),
 changed:task=>session.changed(task),validate:rules.validate})
const library=setupLibrary({store,repository,progress:reviews.status})
const session=createSession({store,repository,rules,reviews,library,recentScores})
setupComparison(store,reviews)
const historyController=createHistory({store,repository,library,
 restore:game=>reviews.restore(game,session.prepare),warm:session.warm})
const playFrom=setupPractice({Chess,store,rules,remember,recall,
 playSound:ui.playSound,motion:()=>Number(ui.motion.value),
 explain:boardView.explain,pieces:boardView.pieces,gradeMove:boardView.gradeMove,
 chooseMove:boardView.chooseMove,pauseReviews:reviews.pause,review:session.playPgn})
store.on('playFrom',playFrom)
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&store.getState().screen==='library')historyController.refreshOnReturn()
})
historyController.start()
if(location.hostname!=='appassets.androidplatform.net'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
