import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { initializeFirestore, connectFirestoreEmulator, memoryLocalCache } from 'firebase/firestore'
import {initializeAppCheck, ReCaptchaV3Provider} from 'firebase/app-check'
const env = import.meta.env
const local = env.VITE_USE_EMULATORS === 'true'
export const configured = Boolean(env.VITE_FIREBASE_PROJECT_ID && env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_APP_ID && env.VITE_FIREBASE_AUTH_DOMAIN)
const app = initializeApp({projectId:env.VITE_FIREBASE_PROJECT_ID || 'demo-school-erp',apiKey:env.VITE_FIREBASE_API_KEY || 'demo-key',authDomain:env.VITE_FIREBASE_AUTH_DOMAIN,appId:env.VITE_FIREBASE_APP_ID})
if (!local && configured && env.VITE_APP_CHECK_SITE_KEY) initializeAppCheck(app,{provider:new ReCaptchaV3Provider(env.VITE_APP_CHECK_SITE_KEY),isTokenAutoRefreshEnabled:true})
export const auth = getAuth(app)
export const db = initializeFirestore(app,{localCache:memoryLocalCache()})
if(local){
 if(!['localhost','127.0.0.1'].includes(location.hostname)) throw Error('Emulators require localhost.')
 connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true})
 connectFirestoreEmulator(db,'127.0.0.1',8080)
}
