import Svg, { Path } from 'react-native-svg';
import { usePets } from '@/hooks/usePets';
import { useEffect,useState } from 'react';
import { Modal,View,Text,Pressable,ScrollView,Alert,StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { colors,fonts } from '@/constants/theme';
import { savedWalks,saveWalk,removeSavedWalk,validPoints,routeDateName,routeDisplayName,type SavedWalk } from '@/lib/savedWalks';
import { getMemoriesForPet } from '@/lib/db';
import { RoutePreview } from './RoutePreview';
function Thumbnail({walk}:{walk:SavedWalk}){
 const points=validPoints(walk.route.points);const first=points[0];
 if(!first)return null;
 const xy=points.map(p=>[(p.longitude-first.longitude)*Math.cos(first.latitude*Math.PI/180),first.latitude-p.latitude]);
 const xs=xy.map(p=>p[0]),ys=xy.map(p=>p[1]);const minX=Math.min(...xs),minY=Math.min(...ys),w=Math.max(...xs)-minX,h=Math.max(...ys)-minY;const scale=60/Math.max(w,h,0.000001);
 const coords=xy.map(([x,y])=>[48+(x-minX-w/2)*scale,40+(y-minY-h/2)*scale]);
 const d=coords.map(([x,y],i)=>`${i===0||points[i].breakBefore?'M':'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ');
 return <View style={styles.thumb}><Svg width={96} height={80} viewBox="0 0 96 80"><Path d={d} stroke={colors.primary} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none"/></Svg></View>;
}
export function RoutePicker({uid,petId,onClose,onChoose}:{uid:string;petId:string;onClose:()=>void;onChoose:(w:SavedWalk)=>void}){
 const {pet}=usePets();
 const [saved,setSaved]=useState<SavedWalk[]>([]),[past,setPast]=useState<SavedWalk[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{let active=true;Promise.all([savedWalks(uid,petId),getMemoriesForPet(petId)]).then(([s,m])=>{if(!active)return;setSaved(s);const unique=new Map<string,SavedWalk>();for(const x of m){if(x.walkRoute&&validPoints(x.walkRoute.points).length>1&&!unique.has(x.memoryId))unique.set(x.memoryId,{id:x.memoryId,name:routeDateName(x.walkRoute),route:x.walkRoute});}setPast([...unique.values()]);}).catch(e=>{if(active)setError(String(e));}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[uid,petId]);
 const back=onClose;
 const list=(items:SavedWalk[])=>items.map(w=><Pressable key={w.id} onPress={()=>onChoose(saved.find(s=>s.id===w.id)??w)} style={styles.item}><Thumbnail walk={w}/><View style={{flex:1,gap:4}}><Text style={styles.name}>{routeDisplayName(w)}</Text>{routeDisplayName(w)!==routeDateName(w.route)&&<Text style={styles.muted}>{routeDateName(w.route)}</Text>}<Text style={styles.muted}>{(w.route.distanceMeters/1609.344).toFixed(2)} mi</Text></View>{saved.some(s=>s.id===w.id)&&<Ionicons name="bookmark" size={18} color={colors.primary}/>}<Ionicons name="chevron-forward" size={20} color={colors.textMuted}/></Pressable>);
 return <Modal visible animationType="slide" onRequestClose={back}><SafeAreaView style={styles.screen}><View style={styles.bar}><View style={styles.leading}><Pressable style={styles.circle} onPress={()=>{onClose();router.push('/challenges/rewards');}}><Ionicons name="gift" size={18} color={colors.primary}/></Pressable><Pressable style={styles.circle} onPress={()=>{onClose();router.push('/family/profile');}}><Ionicons name="person" size={18} color={colors.primary}/></Pressable></View></View><ScrollView contentContainerStyle={styles.content}>{loading&&<Text style={styles.muted}>Loading routes…</Text>}{!!error&&<Text style={styles.muted}>{error}</Text>}<><Text style={styles.heading}>My saved routes</Text>{list(saved)}{!saved.length&&!loading&&<Text style={styles.muted}>No saved routes yet.</Text>}<Text style={styles.heading}>Past family walks</Text>{list(past)}{!past.length&&!loading&&<Text style={styles.muted}>No recorded routes yet.</Text>}</></ScrollView></SafeAreaView></Modal>;
}
const styles=StyleSheet.create({screen:{flex:1,backgroundColor:colors.background},content:{padding:20,gap:12,paddingBottom:32},bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:20,paddingVertical:10,backgroundColor:colors.background},leading:{flex:1,flexDirection:'row',alignItems:'center',marginRight:8},back:{width:32,height:40,marginLeft:-8,alignItems:'center',justifyContent:'center'},title:{flexShrink:1,fontSize:24,fontFamily:fonts.heading,color:colors.text},actions:{flexDirection:'row',alignItems:'center',gap:8},circle:{width:40,height:40,borderRadius:20,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},heading:{fontFamily:fonts.heading,fontSize:20,color:colors.text},name:{fontFamily:fonts.subheading,fontSize:16,color:colors.text},muted:{color:colors.textMuted},item:{flexDirection:'row',alignItems:'center',gap:12,padding:10,borderWidth:1,borderColor:colors.border,borderRadius:16,backgroundColor:colors.surface},thumb:{width:96,height:80,borderRadius:10,backgroundColor:colors.primarySoft,overflow:'hidden'},bookmark:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8,padding:14,borderRadius:18,borderWidth:1,borderColor:colors.primary},bookmarkText:{color:colors.primary,fontFamily:fonts.subheading,fontSize:16},button:{backgroundColor:colors.primary,padding:16,borderRadius:18,alignItems:'center'},white:{color:'white',fontFamily:fonts.heading,fontSize:18}});
