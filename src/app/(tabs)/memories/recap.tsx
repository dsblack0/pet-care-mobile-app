import { canCreateCollage } from "@/lib/collageReward";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import * as Sharing from "expo-sharing";
import * as MediaLibrary from "expo-media-library/legacy";
import { useCallback, useRef, useState } from "react";
import { BackHandler, Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";
import { CollageHeader } from "@/components/memories/CollageHeader";
import { colors, fonts } from "@/constants/theme";
import { usePets } from "@/hooks/usePets";
import { getMemoriesForPet } from "@/lib/db";
import { getImageUrl } from "@/lib/storage";
import { toDate } from "@/lib/homeData";
import { dataVersionStore, selectedPetStore } from "@/lib/store";
import type { Memory } from "@/types/firestore";

const journalPalettes = [
  {paper:"#F1E8FA", ink:"#60448B", tape:"#F7D58E", accent:"#D88CA8", line:"#E4D6F2", caption:"little moments, big love"},
  {paper:"#FFF0E5", ink:"#875846", tape:"#D9E8B9", accent:"#D99085", line:"#F4DDCE", caption:"a little sunshine"},
  {paper:"#E5F1E8", ink:"#426A59", tape:"#F8D9A5", accent:"#8BACA0", line:"#D3E6D8", caption:"adventures with you"},
];
const journalDesigns = [
  {stamp:"paw", label:"LOVE MAIL", corner:"sparkles", tag:"heart", foot:"paw", end:"heart", tape:"#F4BCD0", tilt:1, featured:0, split:0.44, caption:"little moments, big love"},
  {stamp:"heart", label:"PET POST", corner:"flower", tag:"paw", foot:"flower", end:"sparkles", tape:"#D9E8B9", tilt:-1, featured:1, split:0.40, caption:"my favorite little things"},
  {stamp:"camera", label:"SNAPSHOTS", corner:"star", tag:"heart", foot:"star", end:"paw", tape:"#C9DDF5", tilt:1, featured:2, split:0.47, caption:"days worth remembering"},
  {stamp:"sunny", label:"HAPPY DAYS", corner:"heart", tag:"star", foot:"heart", end:"flower", tape:"#F7C8A9", tilt:-1, featured:0, split:0.46, caption:"a pocket full of joy"},
] as const;
type Theme = { title: string; photos: Memory[] };
function themes(memories: Memory[]): Theme[] {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const month = (offset: number) => (d: Date) => d >= new Date(y,m+offset,1) && d < new Date(y,m+offset+1,1);
  const unique = [...new Map(memories.filter(x => !!x.photoPath).map(x => [x.photoPath,x])).values()];
  const group = (title: string, test: (d: Date, x: Memory) => boolean) => ({title, photos: unique.filter(x => test(toDate(x.occurredAt),x))});
  return [group("Last month",month(-1)),group("This month",month(0)),group("On this day",d => d.getFullYear()<y && d.getMonth()===m && d.getDate()===now.getDate()),group("A year ago",d => Math.abs(d.getTime()-new Date(y-1,m,now.getDate()).getTime())<=14*86400000),group("Walking adventures",(_,x)=>x.activityType==="Walk"),group("Family moments",(_,x)=>x.participants.some(p=>p.id!==x.createdBy.id)),group("Year in review",d=>d.getFullYear()===y),group("Growing together",()=>true)].filter(t=>t.photos.length>=2);
}
function select(photos: Memory[], shuffle: boolean) {
  const pool = [...photos];
  if(shuffle) for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
  const chosen: Memory[]=[]; const days=new Set<string>(); const activities=new Set<string>();
  while(pool.length && chosen.length<6){let best=0, score=-1;pool.forEach((x,i)=>{const n=(days.has(toDate(x.occurredAt).toDateString())?0:2)+(activities.has(x.activityType)?0:1);if(n>score){best=i;score=n;}});const x=pool.splice(best,1)[0];chosen.push(x);days.add(toDate(x.occurredAt).toDateString());activities.add(x.activityType);}
  return chosen;
}
export default function RecapScreen(){
  const {pet,pets}=usePets(); const petId=pet?.petId; const version=dataVersionStore.useValue();
  const [designIndex,setDesignIndex]=useState(0); const design=journalDesigns[designIndex];
  const [gridWidth,setGridWidth]=useState(0); const [gridHeight,setGridHeight]=useState(0); const [access,setAccess]=useState<string|null>(null); const [groups,setGroups]=useState<Theme[]>([]); const [theme,setTheme]=useState<Theme|null>(null);
  const [photos,setPhotos]=useState<{id:string;uri:string;date:string}[]>([]); const [loaded,setLoaded]=useState<string[]>([]); const [busy,setBusy]=useState(false); const [message,setMessage]=useState(""); const [loading,setLoading]=useState(true); const ref=useRef<View>(null); const generation=useRef(0);
  useFocusEffect(useCallback(()=>{let active=true; generation.current++;setAccess(null);setTheme(null);setPhotos([]);setGroups([]);setMessage("");setLoading(true);setBusy(false); if(petId) (async()=>{try{if(!await canCreateCollage(petId)){if(active)setMessage("Unlock Collage Couture to create memory collages.");return;}const memories=await getMemoriesForPet(petId);if(active){setGroups(themes(memories));setAccess(petId);}}catch{if(active)setMessage("Could not load memories. Try again.");}finally{if(active)setLoading(false);}})();else setLoading(false);return()=>{active=false;generation.current++;};},[petId,version]));
  const choose=async(t:Theme,shuffle=false)=>{const token=++generation.current;setDesignIndex(old=>(old+1+Math.floor(Math.random()*(journalDesigns.length-1)))%journalDesigns.length);setTheme(t);setPhotos([]);setLoaded([]);setMessage("");setBusy(true);try{const picked=await Promise.all(select(t.photos,shuffle).map(async x=>({id:x.memoryId,date:toDate(x.occurredAt).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}),uri:await getImageUrl(x.photoPath!).catch(()=>null)})));if(token!==generation.current)return;const valid=picked.flatMap(x=>x.uri?[{id:x.id,uri:x.uri,date:x.date}]:[]);setPhotos(valid);if(valid.length<2)setMessage("Not enough available photos.");}catch{if(token===generation.current)setMessage("Could not load photos.");}finally{if(token===generation.current)setBusy(false);}};
  const backToThemes=useCallback(()=>{generation.current++;setTheme(null);setPhotos([]);setLoaded([]);setBusy(false);setMessage("");},[]);
  useFocusEffect(useCallback(()=>{if(!theme)return;const sub=BackHandler.addEventListener("hardwareBackPress",()=>{backToThemes();return true;});return()=>sub.remove();},[theme,backToThemes]));
  const palette=journalPalettes[theme?.title==="Walking adventures"?2:theme?.title==="On this day"||theme?.title==="A year ago"?1:0];
  const ready=gridWidth>40 && gridHeight>100 && photos.length>=2 && photos.every(x=>loaded.includes(x.id));
  const exportImage=async(save:boolean)=>{if(!petId||access!==petId||!ready||busy)return;const token=generation.current;setBusy(true);setMessage("");try{if(!await canCreateCollage(petId)){setAccess(null);setMessage("Unlock Collage Couture to create memory collages.");return;}if(token!==generation.current)return;const uri=await captureRef(ref,{format:"png",result:"tmpfile",width:1080,height:1920});if(token!==generation.current)return;if(save){const permission=await MediaLibrary.requestPermissionsAsync(true);if(!permission.granted)throw new Error("Photo library permission is required.");await MediaLibrary.saveToLibraryAsync(uri);setMessage("Collage saved to your photo gallery!");}else{if(!await Sharing.isAvailableAsync())throw new Error("Sharing is unavailable.");await Sharing.shareAsync(uri,{mimeType:"image/png",UTI:"public.png"});}}catch(e){setMessage(e instanceof Error?e.message:"Could not export collage.");}finally{setBusy(false);}};
  return <SafeAreaView style={s.safe} edges={["top"]}><CollageHeader pet={pet} pets={pets} onSelectPet={id=>selectedPetStore.set(id)} eyebrow={theme?.title ?? "Create collage"} compact showBack onBack={theme ? backToThemes : ()=>router.navigate("/memories")}/><ScrollView contentContainerStyle={s.content}>{loading?<Text>Loading memories…</Text>:access!==petId||!access?<Text>{message||"Select a pet to create collages."}</Text>:!theme?<><Text style={s.title}>Your memories, together</Text>{groups.length===0&&<Text>Not enough photos yet.</Text>}{groups.map(t=><Pressable key={t.title} style={s.tile} onPress={()=>choose(t)}><Ionicons name="images-outline" size={25} color={colors.primary}/><View style={{flex:1}}><Text style={s.heading}>{t.title}</Text><Text style={s.note}>{t.photos.length} photos available</Text></View><Ionicons name="chevron-forward" size={20} color={colors.primary}/></Pressable>)}</>:<>{busy&&photos.length===0&&<Text style={s.note}>Loading photos…</Text>}<View ref={ref} collapsable={false} style={[s.collage,{backgroundColor:palette.paper,borderColor:palette.line}]}>
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>{Array.from({length:24},(_,i)=><View key={i} style={{position:"absolute",top:18+i*32,left:0,right:0,height:1,backgroundColor:palette.line,opacity:0.65}}/>)}</View>
  <View style={s.journalTop}><View style={[s.stamp,{borderColor:palette.accent}]}><Ionicons name={design.stamp} size={22} color={palette.ink}/><Text style={[s.stampText,{color:palette.ink}]}>{design.label}</Text></View><View style={{flex:1,alignItems:"center"}}><Text style={[s.kicker,{color:palette.ink}]}>THE PAWMILY JOURNAL</Text><Text style={[s.collageTitle,{color:palette.ink}]}>{theme.title}</Text></View><Ionicons name={design.corner} size={25} color={palette.accent}/></View>
  <View style={[s.nameTag,{backgroundColor:palette.tape,transform:[{rotate:"-3deg"}]}]}><Ionicons name={design.tag} size={13} color={palette.ink}/><Text style={[s.petName,{color:palette.ink}]}>{pet?.name}</Text></View>
  <View style={s.journalGrid} onLayout={e=>{setGridWidth(e.nativeEvent.layout.width);setGridHeight(e.nativeEvent.layout.height);}}>
    {gridWidth>40&&gridHeight>100&&photos.map((x,i)=>{
      const count=photos.length;
      const rows=count===2?2:Math.ceil(count/2);
      const featuredRow=design.featured%rows;
      const wide=count===2 || (count%2===1 && i===featuredRow*2);
      const pairIndex=count%2===1 && i>featuredRow*2?i-1:i;
      const rowHeight=Math.floor((gridHeight-12)/rows);
      const width=Math.floor(wide?gridWidth*0.82:gridWidth*(pairIndex%2===0?design.split:0.90-design.split));
      const height=Math.max(24,Math.min(Math.floor((width-12)*(wide?0.75:1.15)),rowHeight-43));
      return <View key={`${generation.current}:${x.id}`} style={{width:wide?gridWidth:width,alignItems:"center"}}><View style={[s.frame,{width,marginTop:i%2===0?0:4,marginBottom:0,transform:[{rotate:`${(i%2===0?-3:4)*design.tilt}deg`}]}]}>
        <View pointerEvents="none" style={[s.tape,{backgroundColor:i%2===0?palette.tape:design.tape,transform:[{rotate:`${(i%2===0?-9:8)*design.tilt}deg`}]}]}><View style={s.tapeStripe}/><View style={s.tapeStripe}/><View style={s.tapeStripe}/></View>
        <Image source={{uri:x.uri}} resizeMode="cover" style={[s.photo,{width:width-12,height}]} onLoad={()=>setLoaded(old=>old.includes(x.id)?old:[...old,x.id])} onError={()=>setMessage("A photo could not load. Try shuffling.")}/>
        <View style={s.dateFoot}><Text numberOfLines={1} style={[s.dateText,{color:palette.ink}]}>{x.date}</Text><Ionicons name={i%2===0?design.tag:design.foot} size={13} color={palette.accent}/></View>
      </View></View>;
    })}
  </View>
  <View style={s.journalBottom}><Ionicons name={design.foot} size={20} color={palette.accent} style={{transform:[{rotate:"-25deg"}]}}/><View style={{flex:1,alignItems:"center"}}><Text style={[s.journalCaption,{color:palette.ink}]}>{designIndex===0?palette.caption:design.caption}</Text><Text style={[s.brand,{color:palette.ink}]}>Made with Pawmily</Text></View><Ionicons name={design.end} size={23} color={palette.accent}/></View>
</View><View style={s.actions}><Pressable accessibilityRole="button" accessibilityLabel="Shuffle photos" disabled={busy} style={[s.button,busy&&s.disabled]} onPress={()=>choose(theme,true)}><Ionicons name="shuffle-outline" size={24} color="white"/><Text style={s.white}>Shuffle</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Save image" disabled={busy||!ready} style={[s.button,(!ready||busy)&&s.disabled]} onPress={()=>exportImage(true)}><Ionicons name="download-outline" size={24} color="white"/><Text style={s.white}>Save</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Share collage" disabled={busy||!ready} style={[s.button,(!ready||busy)&&s.disabled]} onPress={()=>exportImage(false)}><Ionicons name="share-social-outline" size={24} color="white"/><Text style={s.white}>Share</Text></Pressable></View>{!!message&&<View accessibilityLiveRegion="polite" style={s.feedback}>{message==="Collage saved to your photo gallery!"&&<Ionicons name="checkmark-circle" size={22} color={colors.primary}/>}<Text style={s.feedbackText}>{message}</Text></View>}</>}</ScrollView></SafeAreaView>;
}
const s=StyleSheet.create({journalTop:{flexDirection:"row",alignItems:"center",width:"100%",gap:6},stamp:{borderWidth:1.5,borderStyle:"dashed",borderRadius:5,padding:5,alignItems:"center",transform:[{rotate:"-9deg"}]},stampText:{fontFamily:fonts.subheading,fontSize:7,letterSpacing:0.5},journalGrid:{width:"100%",flex:1,alignContent:"space-evenly",flexDirection:"row",flexWrap:"wrap",justifyContent:"center",alignItems:"center",columnGap:8,rowGap:4,paddingVertical:4},tape:{position:"absolute",top:-7,left:"30%",width:"40%",height:17,zIndex:2,opacity:0.94,flexDirection:"row",justifyContent:"space-evenly",overflow:"hidden"},tapeStripe:{width:3,height:22,backgroundColor:"rgba(255,255,255,0.4)",transform:[{rotate:"25deg"}]},dateFoot:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:3,paddingTop:5,paddingBottom:3},dateText:{flex:1,fontFamily:fonts.subheading,fontSize:9},journalBottom:{width:"100%",flexDirection:"row",alignItems:"center",gap:8,paddingVertical:3},journalCaption:{fontFamily:fonts.heading,fontSize:17,textAlign:"center"},safe:{flex:1,backgroundColor:colors.background},content:{padding:20,gap:14,paddingBottom:40},title:{fontFamily:fonts.heading,fontSize:24,color:colors.text,textAlign:"center"},heading:{fontFamily:fonts.heading,fontSize:17,color:colors.text},note:{color:colors.textMuted,fontSize:13},tile:{flexDirection:"row",alignItems:"center",gap:12,padding:16,borderRadius:18,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.border},collage:{width:"100%",aspectRatio:9/16,backgroundColor:colors.primarySoft,padding:10,gap:5,alignItems:"center",borderRadius:22,borderWidth:1,borderColor:"#DCD3FA",overflow:"hidden"},decorTop:{width:"100%",flexDirection:"row",justifyContent:"space-between",alignItems:"center"},kicker:{fontFamily:fonts.subheading,fontSize:10,letterSpacing:1.5,color:colors.primary,textAlign:"center"},collageTitle:{fontFamily:fonts.heading,fontSize:23,color:"#493B8C",textAlign:"center"},nameTag:{flexDirection:"row",alignItems:"center",gap:6,backgroundColor:colors.butter,borderRadius:20,paddingHorizontal:14,paddingVertical:5},petName:{fontFamily:fonts.heading,fontSize:16,color:"#493B8C"},grid:{width:"100%",flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:10,paddingVertical:8},frame:{backgroundColor:"white",padding:6,borderRadius:10,borderWidth:0,shadowColor:"#493B8C",shadowOpacity:0.12,shadowRadius:3,shadowOffset:{width:0,height:2},elevation:2},photo:{borderRadius:5,backgroundColor:colors.surface},frameFoot:{height:18,alignItems:"center",justifyContent:"center"},footer:{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:7,paddingVertical:5},brand:{fontFamily:fonts.subheading,fontSize:12,color:colors.primary},feedback:{alignItems:"center",justifyContent:"center",gap:5,padding:12,backgroundColor:colors.primarySoft,borderRadius:14},feedbackText:{fontFamily:fonts.heading,fontSize:15,color:colors.primary,textAlign:"center"},actions:{flexDirection:"row",gap:8},button:{flex:1,minWidth:0,backgroundColor:colors.primary,borderRadius:16,paddingVertical:12,paddingHorizontal:4,alignItems:"center",justifyContent:"center",gap:5,minHeight:72},white:{color:"white",fontFamily:fonts.heading,fontSize:16},disabled:{opacity:0.45},link:{color:colors.primary,fontFamily:fonts.heading,fontSize:16}});
