import Ionicons from "@expo/vector-icons/Ionicons";
import DateTimePicker from "@react-native-community/datetimepicker";
import {DateField} from "@/components/form/DateField";
import {fieldStyles} from "@/components/form/fieldStyles";
import {useCallback,useState} from "react";
import {router,useFocusEffect} from "expo-router";
import {Alert,Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {HomeHeader} from "@/components/home/HomeHeader";
import {SectionHeader} from "@/components/log/SectionHeader";
import {ActivityGrid} from "@/components/log/ActivityGrid";
import {ActivityIcon} from "@/components/home/ActivityIcon";
import {CarePlanCard} from "@/components/pet/CarePlanCard";
import {usePets} from "@/hooks/usePets";
import {useCarePlan} from "@/hooks/useCarePlan";
import {colors,fonts} from "@/constants/theme";
import {currentUserId} from "@/lib/auth";
import {selectedPetStore} from "@/lib/store";
import {dayKey,dayDate,weekDays,careDays,matches} from "@/lib/carePlan";
import {saveTask,type TaskInput,type TaskScope} from "@/lib/carePlanData";
import type {CareSchedule} from "@/types/firestore";
export default function CarePlan(){
 const {pet,pets}=usePets(),{data,error}=useCarePlan(pet?.petId);
 const [day,setDay]=useState(dayKey(new Date())),[offset,setOffset]=useState(0);
 const [form,setForm]=useState<TaskInput|null>(null),[old,setOld]=useState<CareSchedule|undefined>(),[busy,setBusy]=useState(false);
 const [scope,setScope]=useState<TaskScope>("future");
 const [choice,setChoice]=useState<{task:CareSchedule;remove:boolean}|null>(null);
 const [timeOpen,setTimeOpen]=useState(false);
 const [detailId,setDetailId]=useState<string|null>(null);
 useFocusEffect(useCallback(()=>{setForm(null);setOld(undefined);setTimeOpen(false);setDetailId(null);setChoice(null);},[]));
 const today=dayKey(new Date()),uid=currentUserId();
 const anchor=new Date();anchor.setDate(anchor.getDate()+offset*7);
 const days=weekDays(anchor),selected=days.includes(day)?day:days[0];
 const daily=careDays(data?.schedules??[],data?.memories??[],[selected])[0];
 const name=(id?:string|null)=>!id?"Anyone can do":id===uid?"You":data?.members.find(m=>m.userId===id)?.name??"Former member";
 const detail=daily.tasks.find(s=>s.careScheduleId===detailId);
 const detailMemory=detail&&data?.memories.find(m=>matches(detail,m,selected));
 const canLog=(s:CareSchedule)=>selected===today&&(!s.assignedTo||s.assignedTo===uid);
 const log=(s:CareSchedule)=>{setDetailId(null);router.navigate({pathname:"/log",params:{activity:s.activityType,careTaskId:s.careScheduleId,t:String(Date.now())}});};
 const viewMemory=(id:string)=>{setDetailId(null);router.push({pathname:"/memories/[memoryId]",params:{memoryId:id}});};
 const remove=(s:CareSchedule,chosen:TaskScope)=>{if(pet)void saveTask(pet.petId,null,s,selected,chosen).then(()=>setDetailId(null)).catch(e=>Alert.alert("Could not remove",String(e)));};
 const choose=(s:CareSchedule,removeAction:boolean)=>{setScope("single");setChoice({task:s,remove:removeAction});};
 const start=(s?:CareSchedule)=>{setDetailId(null);setTimeOpen(false);setOld(s);setForm(s?{name:s.name??s.activityType,activityType:s.activityType,scheduledTime:s.scheduledTime,recurrence:s.recurrence,assignedTo:s.assignedTo??null,startDay:s.startDay??today,weekdays:s.weekdays??[],notes:s.notes??""}:{name:"",activityType:"Feed",scheduledTime:null,recurrence:"daily",assignedTo:null,startDay:selected<today?today:selected,weekdays:[],notes:""});};
 const update=(p:Partial<TaskInput>)=>setForm(f=>f?{...f,...p}:f);
 const save=async()=>{if(!pet||!form||busy)return;setBusy(true);try{if(form.scheduledTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.scheduledTime))throw Error("Use HH:MM (24-hour time).");if(!form.startDay||!/^\d{4}-\d{2}-\d{2}$/.test(form.startDay)||!Number.isFinite(dayDate(form.startDay).getTime())||dayKey(dayDate(form.startDay))!==form.startDay)throw Error("Enter a valid date.");if(form.recurrence==="custom"&&!form.weekdays?.length)throw Error("Choose at least one day.");await saveTask(pet.petId,form,old,selected,scope);setForm(null);}catch(e){Alert.alert("Could not save task",String(e));}finally{setBusy(false);}};
 const button=(label:string,fn:()=>void,active:boolean|undefined=false)=><Pressable onPress={fn} style={[styles.button,active&&styles.active]}><Text style={[styles.label,active&&{color:"white"}]}>{label}</Text></Pressable>;
 return <SafeAreaView style={styles.safe} edges={["top"]}><HomeHeader pet={pet} pets={pets} onSelectPet={id=>{selectedPetStore.set(id);setForm(null);setDetailId(null);}} eyebrow={form?(old?"Edit care task":"Add care task"):"Care Plan"} compact showBack onBack={form?()=>{setTimeOpen(false);setForm(null);}:undefined}/>
 <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
 {error?<Text>{error}</Text>:null}
 {form?<><SectionHeader title="Activity" hint="Required"/><ActivityGrid selected={form.activityType} onSelect={activityType=>update({activityType})} species={pet?.species}/>
 <SectionHeader title="Task name" hint="Required"/><TextInput style={styles.input} value={form.name} onChangeText={name=>update({name})}/>
 <SectionHeader title="Schedule" hint="Required"/>{(["daily","custom","once"] as const).map(v=><View key={v}>{button(v==="daily"?"Every day":v==="custom"?"Specific days":"One-time task",()=>update({recurrence:v}),form.recurrence===v)}</View>)}
 {form.recurrence==="custom"&&<View style={styles.row}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map((d,i)=><View key={d}>{button(d,()=>update({weekdays:form.weekdays?.includes(i)?form.weekdays.filter(x=>x!==i):[...(form.weekdays??[]),i]}),form.weekdays?.includes(i))}</View>)}</View>}
 {!old&&<><SectionHeader title={form.recurrence==="once"?"Date":"Start date"} hint="Required"/><DateField label="Start date" value={dayDate(form.startDay??today)} minimumDate={dayDate(today)} onChange={d=>update({startDay:dayKey(d)})}/></>}
 <SectionHeader title="Time" hint="Optional"/><Pressable style={fieldStyles.box} onPress={()=>setTimeOpen(true)} accessibilityRole="button" accessibilityLabel="Choose care task time"><Text style={fieldStyles.text}>{form.scheduledTime?timeValue(form.scheduledTime).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):"Anytime"}</Text><Ionicons name="time-outline" size={21} color={colors.primary}/></Pressable>
 {form.scheduledTime&&<Pressable onPress={()=>{setTimeOpen(false);update({scheduledTime:null});}}><Text style={styles.link}>Clear time</Text></Pressable>}
 {timeOpen&&<View style={styles.card}>{Platform.OS==="ios"&&<Pressable onPress={()=>setTimeOpen(false)}><Text style={styles.link}>Done</Text></Pressable>}<DateTimePicker mode="time" display={Platform.OS==="ios"?"spinner":"default"} value={timeValue(form.scheduledTime)} onValueChange={(_,d)=>{if(Platform.OS!=="ios")setTimeOpen(false);update({scheduledTime:`${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`});}} onDismiss={()=>setTimeOpen(false)}/></View>}
 <SectionHeader title="Who can complete this task?" hint="Required"/>{[null,...(data?.members??[]).map(m=>m.userId)].map(id=><View key={id??"any"}>{button(name(id),()=>update({assignedTo:id}),form.assignedTo===id)}</View>)}
 <SectionHeader title="Notes" hint="Optional"/><TextInput multiline style={styles.input} value={form.notes} onChangeText={notes=>update({notes})}/>
 {old&&<Text style={styles.muted}>{scope==="single"?"Editing this task only.":scope==="week"?"Editing through Saturday.":"Editing this and future tasks."}</Text>}
 <Pressable disabled={busy} style={[styles.confirm,busy&&{opacity:0.45}]} onPress={()=>void save()}>{!old&&<Ionicons name="add" size={22} color="white"/>}<Text style={styles.confirmText}>{busy?"Saving…":old?"Save changes":"Add care task"}</Text></Pressable>
 </>:<>{pet&&<CarePlanCard petId={pet.petId} showLink={false}/>}<View style={styles.card}><View style={styles.weekHeader}><Pressable accessibilityLabel="Previous week" onPress={()=>setOffset(v=>v-1)} style={styles.arrow}><Ionicons name="chevron-back" size={20} color={colors.primary}/></Pressable><Text style={styles.label}>{dayDate(days[0]).toLocaleDateString(undefined,{month:"short",day:"numeric"})} – {dayDate(days[6]).toLocaleDateString(undefined,{month:"short",day:"numeric"})}</Text><Pressable accessibilityLabel="Next week" onPress={()=>setOffset(v=>v+1)} style={styles.arrow}><Ionicons name="chevron-forward" size={20} color={colors.primary}/></Pressable></View>
 <View style={styles.weekRow}>{days.map((d,i)=><Pressable key={d} accessibilityRole="button" accessibilityState={{selected:selected===d}} onPress={()=>setDay(d)} style={[styles.weekDay,selected===d&&styles.active]}><Text style={[styles.weekCaption,selected===d&&styles.white]}>{["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][i]}</Text><Text style={[styles.weekNumber,selected===d&&styles.white]}>{dayDate(d).getDate()}</Text><View style={[styles.dot,d===today&&{backgroundColor:selected===d?"white":colors.primary}]}/></Pressable>)}</View></View>
 <Text style={styles.title}>{daily.done} of {daily.tasks.length} completed</Text>
 {!daily.tasks.length&&<Text style={styles.muted}>Nothing planned for this day.</Text>}
 {daily.tasks.map(s=>{const m=data?.memories.find(m=>matches(s,m,selected));return <View key={s.careScheduleId} style={[styles.card,styles.taskRow]}>
 <Pressable style={styles.taskMain} accessibilityRole="button" accessibilityLabel={`Details for ${s.name??s.activityType}`} onPress={()=>setDetailId(s.careScheduleId)}><ActivityIcon activityType={s.activityType}/><View style={{flex:1}}><Text style={styles.label}>{s.name??s.activityType}</Text><Text style={styles.muted}>{displayTime(s.scheduledTime)} · {name(s.assignedTo)}</Text>{m&&<Text style={styles.muted}>Completed</Text>}</View></Pressable>
 {!m&&canLog(s)&&button("Log",()=>log(s),true)}<Pressable accessibilityRole="button" accessibilityLabel="Open task details" onPress={()=>setDetailId(s.careScheduleId)} hitSlop={8}><Ionicons name="chevron-forward" size={18} color={colors.textMuted}/></Pressable></View>;})}
 <Pressable style={styles.confirm} onPress={()=>start()}><Ionicons name="add" size={22} color="white"/><Text style={styles.confirmText}>Add care task</Text></Pressable></>}
 </ScrollView>
 <Modal visible={!!detail&&!form} transparent animationType="slide" onRequestClose={()=>{setChoice(null);setDetailId(null);}}>
 <View style={styles.overlay}><Pressable style={{flex:1}} accessibilityLabel="Close task details" onPress={()=>{setChoice(null);setDetailId(null);}}/>{detail&&<SafeAreaView edges={["bottom"]} style={styles.sheet}><ScrollView contentContainerStyle={{gap:16,padding:20}}>
 {choice?<><Text style={styles.title}>{choice.remove?"Remove":"Edit"} {choice.task.recurrence==="once"?"task":"recurring task"}</Text><Text style={styles.muted}>{choice.task.name??choice.task.activityType}</Text>{choice.task.recurrence!=="once"&&([ ["single","This task only"],["week","This week (through Saturday)"],["future","This and all future tasks"] ] as const).map(([v,label])=><View key={v}>{button(label,()=>setScope(v),scope===v)}</View>)}{choice.remove&&<Text style={styles.muted}>Previous care history and memories will not be deleted.</Text>}<View style={styles.taskRow}><Pressable style={styles.outline} onPress={()=>setChoice(null)}><Text>Cancel</Text></Pressable><Pressable style={[styles.outline,{backgroundColor:choice.remove?"#B42318":colors.primary}]} onPress={()=>{const c=choice;setChoice(null);if(c.remove)remove(c.task,scope);else start(c.task);}}><Text style={{color:"white"}}>{choice.remove?"Remove task":"Continue"}</Text></Pressable></View></>:<><View style={styles.handle}/><View style={styles.taskRow}><ActivityIcon activityType={detail.activityType}/><View style={{flex:1}}><Text style={styles.title}>{detail.name??detail.activityType}</Text><Text style={styles.muted}>Care task details</Text></View><Pressable accessibilityLabel="Close" onPress={()=>setDetailId(null)}><Ionicons name="close" size={24} color={colors.textMuted}/></Pressable></View>
 {([ ["calendar-outline","Schedule",scheduleLabel(detail)], ["calendar-outline","Date",dayDate(selected).toLocaleDateString()], ["time-outline","Time",displayTime(detail.scheduledTime)], ["person-outline","Assigned to",name(detail.assignedTo)], ["checkmark-circle-outline","Status",detailMemory?`Completed by ${name(detailMemory.createdBy.id)}`:selected<today?"Not logged":selected===today?"Not completed":"Scheduled"] ] as const).map(([icon,label,value])=><View key={label} style={styles.taskRow}><Ionicons name={icon} size={22} color={colors.primary}/><View style={{flex:1}}><Text style={styles.muted}>{label}</Text><Text style={styles.label}>{value}</Text></View></View>)}
 {detail.notes?.trim()&&<View style={{gap:6}}><Text style={styles.label}>Notes</Text><Text style={{color:colors.text}}>{detail.notes}</Text></View>}
 {detailMemory?<Pressable style={styles.confirm} onPress={()=>viewMemory(detailMemory.memoryId)}><Text style={styles.confirmText}>View memory</Text></Pressable>:canLog(detail)?<Pressable style={styles.confirm} onPress={()=>log(detail)}><Ionicons name="add" size={22} color="white"/><Text style={styles.confirmText}>Log memory</Text></Pressable>:null}
 {selected>=today&&<View style={styles.taskRow}><Pressable style={[styles.outline,{borderColor:colors.primary}]} onPress={()=>choose(detail,false)}><Ionicons name="pencil-outline" size={18} color={colors.primary}/><Text style={{color:colors.primary,fontFamily:fonts.subheading}}>Edit task</Text></Pressable><Pressable style={[styles.outline,{borderColor:"#B42318"}]} onPress={()=>choose(detail,true)}><Ionicons name="trash-outline" size={18} color="#B42318"/><Text style={{color:"#B42318",fontFamily:fonts.subheading}}>Remove task</Text></Pressable></View>}
 </>}</ScrollView></SafeAreaView>}</View></Modal></SafeAreaView>;
}
function displayTime(time?:string|null){return time?timeValue(time).toLocaleTimeString(undefined,{hour:"numeric",minute:"2-digit"}):"Anytime";}
function scheduleLabel(s:CareSchedule){return s.recurrence==="daily"?"Every day":s.recurrence==="once"?"One-time task":s.recurrence==="custom"?(s.weekdays??[]).map(d=>["Sun","Mon","Tue","Wed","Thu","Fri","Sat"][d]).join(", "):s.recurrence;}
function timeValue(time?:string|null){const d=new Date();if(time){const [h,m]=time.split(":").map(Number);d.setHours(h,m,0,0);}return d;}
const styles=StyleSheet.create({taskRow:{flexDirection:"row",alignItems:"center",gap:8},taskMain:{flex:1,flexDirection:"row",alignItems:"center",gap:8},overlay:{flex:1,backgroundColor:"rgba(0,0,0,0.4)",justifyContent:"flex-end"},sheet:{backgroundColor:colors.surface,borderTopLeftRadius:24,borderTopRightRadius:24,maxHeight:"85%"},handle:{width:36,height:4,borderRadius:2,backgroundColor:colors.border,alignSelf:"center"},outline:{flex:1,borderWidth:1,borderRadius:12,padding:10,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:5},confirm:{height:58,borderRadius:18,backgroundColor:colors.primary,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8},confirmText:{fontSize:18,fontFamily:fonts.heading,color:"white"},link:{color:colors.primary,fontFamily:fonts.subheading},weekHeader:{flexDirection:"row",alignItems:"center",justifyContent:"space-between"},arrow:{width:32,height:32,borderRadius:16,backgroundColor:colors.primarySoft,alignItems:"center",justifyContent:"center"},weekRow:{flexDirection:"row",gap:3},weekDay:{flex:1,minWidth:0,alignItems:"center",paddingVertical:9,borderRadius:12,backgroundColor:colors.background,gap:4},weekCaption:{fontSize:10,color:colors.textMuted},weekNumber:{fontSize:16,fontFamily:fonts.heading,color:colors.text},white:{color:"white"},dot:{width:5,height:5,borderRadius:3,backgroundColor:"transparent"},safe:{flex:1,backgroundColor:colors.background},content:{padding:20,gap:16,paddingBottom:40},row:{flexDirection:"row",alignItems:"center",flexWrap:"wrap",gap:6,justifyContent:"space-between"},card:{backgroundColor:colors.surface,borderRadius:18,padding:14,borderWidth:1,borderColor:colors.border,gap:8},title:{fontFamily:fonts.heading,fontSize:20,color:colors.text},label:{fontFamily:fonts.subheading,color:colors.text},muted:{color:colors.textMuted},button:{padding:10,borderRadius:12,backgroundColor:colors.primarySoft},active:{backgroundColor:colors.primary},input:{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:16,padding:16,minHeight:52,fontSize:16,color:colors.text}});
