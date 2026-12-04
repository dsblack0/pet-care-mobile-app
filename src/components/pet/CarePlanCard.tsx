import {router} from "expo-router";
import {View,Text,Pressable,StyleSheet} from "react-native";
import {colors,fonts} from "@/constants/theme";
import {ProgressBar} from "@/components/home/ProgressBar";
import {useCarePlan} from "@/hooks/useCarePlan";
import {careDays,weekDays} from "@/lib/carePlan";
export function CarePlanCard({petId,title="Weekly Care Bonus",showLink=true}:{petId:string;title?:string;showLink?:boolean}){
 const {data,error}=useCarePlan(petId);
 const days=careDays(data?.schedules??[],data?.memories??[],weekDays());
 const count=days.filter(d=>d.complete).length;
 const last=new Date();last.setDate(last.getDate()-7);const prior=careDays(data?.schedules??[],data?.memories??[],weekDays(last));const priorCount=prior.filter(d=>d.complete).length;
 return <View style={styles.card}><Text style={styles.title}>{title}</Text>
 <Text style={styles.text}>Complete all daily care tasks on 5 days, Sunday–Saturday, for +5 points.</Text>
 <Text style={styles.title}>{count} of 5 days</Text><ProgressBar value={Math.min(count/5,1)}/>
 <View style={styles.row}>{days.map((d,i)=><View key={d.day} style={styles.day}><Text style={styles.text}>{["S","M","T","W","T","F","S"][i]}</Text><Text style={[styles.mark,d.complete&&{backgroundColor:colors.primary,color:"white"}]}>{d.complete?"✓":"–"}</Text></View>)}</View>
 <Text style={styles.text}>{error||(!data?"Loading…":count>=5?"Goal reached! Bonus evaluated after Saturday.":"Bonus evaluated after Saturday.")}</Text>
 {data&&priorCount>=5&&<Text style={styles.link}>Last week: +5 points qualified</Text>}
 {showLink&&<Pressable onPress={()=>router.push("/family/care-plan")}><Text style={styles.link}>View Care Plan ›</Text></Pressable>}</View>;
}
const styles=StyleSheet.create({card:{backgroundColor:colors.surface,borderColor:colors.border,borderWidth:1,borderRadius:20,padding:16,gap:10},title:{fontFamily:fonts.heading,fontSize:19,color:colors.text},text:{color:colors.textMuted},row:{flexDirection:"row",justifyContent:"space-between"},day:{alignItems:"center",gap:4},mark:{backgroundColor:colors.track,color:colors.textMuted,borderRadius:15,width:30,height:30,textAlign:"center",textAlignVertical:"center",lineHeight:30},link:{color:colors.primary,fontFamily:fonts.subheading}});
