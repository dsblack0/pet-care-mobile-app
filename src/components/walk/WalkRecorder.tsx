import { usePets } from '@/hooks/usePets';
import * as Location from 'expo-location';
import { useEffect,useState } from 'react';
import { Modal,ScrollView,Pressable,StyleSheet,Text,View,Linking,Platform,Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors,fonts } from '@/constants/theme';
import { auth } from '@/lib/auth';
import { readWalk,writeWalk,startWalk,pauseWalk,elapsed,distance,TASK,type Session } from '@/lib/walkSession';
import type { WalkRoute, WalkPoint } from '../../../models/memories';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { RoutePreview } from './RoutePreview';
export function WalkRecorder({onCancel,onFinish,reference}:{onCancel:()=>void;onFinish:(route:WalkRoute)=>void;reference?:WalkRoute}){
 const {pet}=usePets();
 const [session,setSession]=useState<Session|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(true),[seconds,setSeconds]=useState(0);
 const [position,setPosition]=useState<WalkPoint>();
 const [next,setNext]=useState(0);
 const [guideError,setGuideError]=useState('');
 useEffect(()=>{if(!reference)return;let active=true;let sub:Location.LocationSubscription|undefined;void (async()=>{const p=await Location.requestForegroundPermissionsAsync();if(!p.granted||(Platform.OS==='android'?p.android?.accuracy!=='fine':p.ios?.accuracy!=='full'))throw Error('Precise location required for route guidance.');if(!active)return;sub=await Location.watchPositionAsync({accuracy:Location.Accuracy.High,distanceInterval:3,timeInterval:2000},fix=>{if(active&&(fix.coords.accuracy??Infinity)<=20)setPosition({latitude:fix.coords.latitude,longitude:fix.coords.longitude});});if(!active)sub.remove();})().catch(e=>{if(active)setGuideError(String(e));});return()=>{active=false;sub?.remove();};},[reference]);
 useEffect(()=>{if(!reference||!position)return;setNext(i=>{let j=i;while(j<reference.points.length&&distance(position,reference.points[j])<=15)j++;return j;});},[position,reference]);
 const target=reference?.points[next];
 const owner=auth.currentUser?.uid;
 useEffect(()=>{let alive=true;const refresh=async()=>{try{const s=await readWalk();if(alive){const ownedSession=s && s.owner===owner?s:null;setSession(ownedSession);setSeconds(ownedSession?elapsed(ownedSession):0);}}catch(e){if(alive)setError(String(e));}};void refresh().finally(()=>{if(alive)setBusy(false);});const timer=setInterval(()=>void refresh(),1000);return()=>{alive=false;clearInterval(timer);};},[owner]);
 async function action(fn:()=>Promise<void>){setBusy(true);setError('');try{await fn();}catch(e){setError(String(e));}finally{setBusy(false);}}
 async function begin(){if(!owner)throw Error('Sign in first.');const existing=await readWalk();if(existing&&existing.owner!==owner)throw Error('Another account has an unfinished walk on this device.');const p=await Location.requestForegroundPermissionsAsync();if(!p.granted||(Platform.OS==='android'?p.android?.accuracy!=='fine':p.ios?.accuracy!=='full'))throw Error('Precise location required. Enable it in Settings.');const bg=await Location.requestBackgroundPermissionsAsync();if(!bg.granted)throw Error('Allow background location in Settings to record with the screen locked.');if(await Location.hasStartedLocationUpdatesAsync(TASK))return;const s=existing??{owner,points:[],distanceMeters:0,durationSeconds:0,startedAtMs:Date.now(),running:false,lastAt:0,activeSince:0,lastAccuracy:0,gap:true};if(s.running){s.running=false;s.durationSeconds+=Math.max(0,Math.floor((s.lastAt-s.activeSince)/1000));}await startWalk(s);setSession(s);}
 async function finish(){const s=await pauseWalk();if(!s||s.owner!==owner)throw Error('No recording to finish.');await writeWalk(null);onFinish({points:s.points,distanceMeters:s.distanceMeters,durationSeconds:s.durationSeconds,startedAtMs:s.startedAtMs});}
 const button=(label:string,fn:()=>Promise<void>)=><Pressable disabled={busy} style={[styles.button,busy&&{opacity:.5}]} onPress={()=>void action(fn)}><Text style={styles.white}>{label}</Text></Pressable>;
 return <Modal visible animationType="slide" onRequestClose={onCancel}><SafeAreaView style={styles.screen}><View style={headerStyles.bar}>
  <View style={headerStyles.leading}>
    <Pressable style={headerStyles.back} onPress={onCancel} accessibilityRole="button" accessibilityLabel="Back" hitSlop={8}>
      <Ionicons name="chevron-back" size={26} color={colors.text}/>
    </Pressable>
    <View style={{flexShrink:1}}><Text style={{fontSize:13,color:colors.textMuted,marginBottom:-2}} numberOfLines={1}>Record Walk</Text><Text style={headerStyles.title} numberOfLines={1}>{pet?.name ?? ""}</Text></View>
  </View>
  <View style={headerStyles.actions}>
    <Pressable style={headerStyles.circle} onPress={()=>{onCancel();router.push('/family/tutorials');}} accessibilityRole="button" accessibilityLabel="Help"><Ionicons name="help" size={20} color={colors.primary}/></Pressable>
    <Pressable style={headerStyles.circle} onPress={()=>{onCancel();router.push('/challenges/rewards');}} accessibilityRole="button" accessibilityLabel="Rewards"><Ionicons name="gift" size={18} color={colors.primary}/></Pressable>
    <Pressable style={headerStyles.circle} onPress={()=>{onCancel();router.push('/family/profile');}} accessibilityRole="button" accessibilityLabel="Profile"><Ionicons name="person" size={18} color={colors.primary}/></Pressable>
  </View>
 </View><ScrollView contentContainerStyle={styles.content}><Text style={styles.text}>{error||(session?.running?'Recording · You can lock your screen.':session?'Unfinished walk · Resume or finish.':'Start a new GPS walk.')}</Text>{error?<Pressable onPress={()=>void Linking.openSettings()}><Text style={styles.text}>Open Settings</Text></Pressable>:null}<RoutePreview points={session?.points??[]} reference={reference?.points} position={position} live/>{reference&&<View style={{gap:6}}><Text style={styles.text}>Blue: saved route · Purple: your recording</Text><Text style={styles.text}>{guideError||(position?(target?`Next waypoint: ${Math.round(distance(position,target))} m · ${next}/${reference.points.length} reached`:'Route complete'):'Waiting for precise GPS…')}</Text>{position&&target&&<Text style={styles.text}>{direction(position,target)} toward next waypoint</Text>}{target&&<Pressable onPress={()=>setNext(i=>i+1)}><Text style={styles.discard}>Skip waypoint</Text></Pressable>}</View>}<Text style={styles.title}>{((session?.distanceMeters??0)/1609.344).toFixed(2)} mi · {Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</Text>{session?.running?button('Pause walk',async()=>{setSession(await pauseWalk());}):button(session?'Resume walk':'Start walk',begin)}{session&&button('Stop & finish walk',finish)}{session&&<Pressable onPress={()=>Alert.alert('Discard walk?','Recorded coordinates will be deleted.',[{text:'Cancel'},{text:'Discard',style:'destructive',onPress:()=>void action(async()=>{await pauseWalk();await writeWalk(null);setSession(null);onCancel();})}])}><Text style={styles.discard}>Discard recording</Text></Pressable>}</ScrollView></SafeAreaView></Modal>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},content:{padding:20,gap:14,paddingBottom:32},discard:{color:colors.primary,fontSize:16,textAlign:"center",paddingVertical:10},title:{fontFamily:fonts.heading,fontSize:24,color:colors.text},text:{color:colors.textMuted,fontSize:16},button:{backgroundColor:colors.primary,padding:14,borderRadius:18,alignItems:'center'},white:{color:'white',fontFamily:fonts.heading,fontSize:18}});

// Local header mirrors the compact HomeHeader without changing shared navigation.
const headerStyles=StyleSheet.create({
 bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingVertical:10,backgroundColor:colors.background},
 leading:{flex:1,flexDirection:'row',alignItems:'center',marginRight:8},
 back:{width:32,height:40,marginLeft:-8,alignItems:'center',justifyContent:'center'},
 title:{flexShrink:1,fontSize:24,fontFamily:fonts.heading,color:colors.text},
 actions:{flexDirection:'row',alignItems:'center',gap:8},
 circle:{width:40,height:40,borderRadius:20,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},
});

function direction(a:WalkPoint,b:WalkPoint){const r=Math.PI/180;const d=(b.longitude-a.longitude)*r;const angle=(Math.atan2(Math.sin(d)*Math.cos(b.latitude*r),Math.cos(a.latitude*r)*Math.sin(b.latitude*r)-Math.sin(a.latitude*r)*Math.cos(b.latitude*r)*Math.cos(d))/r+360)%360;return ["North","Northeast","East","Southeast","South","Southwest","West","Northwest"][Math.round(angle/45)%8];}
