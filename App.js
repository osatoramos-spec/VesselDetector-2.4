import React, {useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Image,NativeModules,Pressable,ScrollView,StatusBar,StyleSheet,Switch,Text,View} from 'react-native';
import Video from 'react-native-video';
import AreaChart from './src/AreaChart';
import {compression} from './src/analysis';
import DicomMetadata from './src/DicomMetadata';

const engine = NativeModules.VesselEngine;
function Button({children,onPress,disabled,primary}) {
  const isDisabled = Boolean(disabled);
  return <Pressable accessibilityRole="button" accessibilityState={{disabled:isDisabled}}
    onPress={onPress} disabled={isDisabled} style={({pressed})=>[s.button,primary&&s.primary,isDisabled&&s.disabled,pressed&&s.pressed]}>
    <Text style={[s.btnText,primary&&s.white]}>{children}</Text></Pressable>;
}
function Card({title,children}) {
  return <View style={s.card}><Text style={s.heading}>{title}</Text>{children}</View>;
}

function FrameImage({row, overlay, small=false}) {
  return <View style={[s.viewer,small && {minHeight:90}]}><View style={{aspectRatio:row.width/row.height,maxWidth:'100%',height:Math.min(small?110:320,(small?100:260)*row.height/row.width)}}>
    <Image fadeDuration={0} style={StyleSheet.absoluteFill} resizeMode="stretch" source={{uri:'file://'+row.path}}/>
    {overlay && row.mask && <Image fadeDuration={0} style={StyleSheet.absoluteFill} resizeMode="stretch" source={{uri:'file://'+row.mask}}/>}
  </View></View>;
}

export default function App() {
  const [model,setModel]=useState(false), [study,setStudy]=useState(null);
  const [frame,setFrame]=useState(0), [overlay,setOverlay]=useState(true);
  const [rest,setRest]=useState(null), [pressed,setPressed]=useState(null);
  const [busy,setBusy]=useState(''), [notice,setNotice]=useState('');
  const [failed,setFailed]=useState(false);
  const [playing,setPlaying]=useState(false);
  const last=(study?.frames.length ?? 0)-1;
  const player = useRef(null);
  const current = useRef(0);
  const running = useRef(false);
  const [loadedPath,setLoadedPath] = useState(null);
  const videoPath = study?.model && overlay ? study.maskedPreview : study?.preview;
  const activePath = useRef(null);
  activePath.current = videoPath;
  const playable = !!videoPath && loadedPath === videoPath;

  function play(value){
    running.current = value;
    setPlaying(value);
  }
  function select(index){
    current.current = index;
    setFrame(index);
  }
  function seek(index){
    play(false);
    select(index);
    player.current?.seek(index / 25);
  }
  function indexAt(seconds){
    return Math.min(last, Math.max(0, Math.floor(seconds * 25 + 0.0001)));
  }
  async function freeze(mark){
    const instance = player.current;
    const path = activePath.current;
    const wasPlaying = running.current;
    play(false);
    let index = current.current;
    if (wasPlaying && instance){
      try {
        const seconds = await instance.getCurrentPosition();
        if (Number.isFinite(seconds)) index = indexAt(seconds);
      } catch { /* The latest playback event supplies the fallback position. */ }
    }
    if (path !== activePath.current || instance !== player.current) return;
    seek(index);
    mark?.(index);
  }
  function togglePlay(){
    if(running.current){freeze();return;}
    if(current.current===last) seek(0);
    play(true);
  }
  useEffect(()=>{
    const listener=AppState.addEventListener('change',state=>{if(state!=='active')play(false);});
    return ()=>listener.remove();
  },[]);
  const lock=useRef(false);
  useEffect(()=>{engine.hasModel().then(setModel).catch(e=>{setFailed(true);setNotice(e.message);});},[]);
  async function perform(message, action) {
    if(lock.current) return;
    play(false);lock.current=true;setBusy(message);setNotice('');setFailed(false);
    try {await action();} catch(e){setFailed(true);setNotice(e.message || String(e));}
    finally {lock.current=false;setBusy('');}
  }
  function clearMarks(){setRest(null);setPressed(null);}
  function open(kind){perform('Preparando vídeo…',async()=>{
    const uri=await engine.pick(); if(!uri)return;
    const next=JSON.parse(await engine.openStudy(uri,kind));
    setStudy(next);select(0);clearMarks();setOverlay(true);
  });}
  function install(){perform('Carregando modelo…',async()=>{
    const uri=await engine.pick();if(!uri)return;
    await engine.installModel(uri);setModel(true);
    if(study)setStudy({...study,model:null});clearMarks();setNotice('Modelo pronto para análise.');
  });}
  function analyze(){perform('Segmentando os quadros no dispositivo…',async()=>{
    setStudy(JSON.parse(await engine.analyze(study.id)));select(0);clearMarks();
  });}
  function exportDicom(){perform('Preparando DICOM…',async()=>{
    if(await engine.saveDicom(study.id,rest ?? -1,pressed ?? -1)){
      setNotice('DICOM com máscaras exportado.');
    }
  });}
  const row=study?.frames[frame], ready=!!study?.model;
  const metric=ready?compression(study.frames,rest,pressed):null;
  return <View style={s.page}><StatusBar barStyle="light-content" backgroundColor="#123f46"/>
    <View style={s.header}><Text style={s.brand}>VesselDetector <Text style={s.version}>2.4</Text></Text>
    <Text style={s.subtitle}>Ultrassonografia vascular</Text></View>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Card title="Importar exame"><View style={s.row}>
        <Button disabled={busy} primary onPress={()=>open('DICOM')}>Abrir DICOM</Button>
        <Button disabled={busy} onPress={()=>open('Vídeo')}>Abrir vídeo</Button>
      </View><View style={s.rule}/><Text style={s.label}>Modelo local · {model?'disponível':'aguardando modelo'}</Text>
      <Button disabled={busy} onPress={install}>{model?'Trocar modelo':'Importar modelo'}</Button></Card>
      {!!busy && <View style={s.row}><ActivityIndicator color="#097b70"/><Text accessibilityLiveRegion="polite" style={s.label}>{busy}</Text></View>}
      {!!notice && <Text accessibilityLiveRegion="polite" style={[s.notice,failed&&s.error]}>{notice}</Text>}
      {row && <Card title="Revisão do vídeo">
        <Text style={s.label}>{study.kind} · {study.frames.length} de {study.total} quadros</Text>
        <Video key={videoPath} ref={player} source={{uri:'file://'+videoPath}}
          style={{width:'100%',height:280,backgroundColor:'#101b1e'}} resizeMode="contain"
          paused={!playing || !playable} muted progressUpdateInterval={40}
          onLoad={()=>{
            if(activePath.current!==videoPath)return;
            player.current?.seek(current.current/25);
            setLoadedPath(videoPath);
          }}
          onProgress={({currentTime})=>{
            if(activePath.current===videoPath && running.current)select(indexAt(currentTime));
          }}
          onEnd={()=>{if(activePath.current===videoPath)seek(last);}}
          onError={()=>{
            if(activePath.current!==videoPath)return;
            play(false);setLoadedPath(null);setFailed(true);setNotice('Falha ao reproduzir o vídeo de revisão.');
          }}/>
        <Text style={s.label}>Quadro {row.index} {row.ms!=null?' · '+(row.ms/1000).toFixed(2)+' s':''}</Text>
        <View style={s.row}><Button primary disabled={busy||!playable||last<1} onPress={togglePlay}>{playing?"Pausar":"Reproduzir · 25 fps"}</Button><Button disabled={busy||!playable||frame===0} onPress={()=>seek(frame-1)}>Anterior</Button>
          <Button disabled={busy||!playable||frame===study.frames.length-1} onPress={()=>seek(frame+1)}>Próximo</Button></View>
        <Text style={s.small}>Toque na barra para navegar</Text>
        <View accessibilityRole="adjustable" accessibilityLabel="Selecionar quadro" style={s.track} onStartShouldSetResponder={()=>true}
          onResponderRelease={e=>{if(!busy && playable)seek(Math.round(Math.min(1,Math.max(0,e.nativeEvent.locationX/260))*(study.frames.length-1)));}}>
          <View pointerEvents="none" style={{height:6,width:'100%',backgroundColor:'#c5d5d5'}}/>
          <View pointerEvents="none" style={[s.thumb,{left:Math.min(246,246*frame/Math.max(1,study.frames.length-1))}]}/>
        </View>
        {ready?<><View style={s.between}><Text style={s.label}>Sobrepor máscaras</Text><Switch value={overlay} disabled={!!busy || !playable} onValueChange={value=>{play(false);setLoadedPath(null);setOverlay(value);}}/></View>
        <Text style={s.key}>Artéria · laranja    Veia · azul</Text></>:
        <Button disabled={busy||!model} primary onPress={analyze}>Segmentar exame</Button>}
      </Card>}
      {study?.metadata && <Card title="Metadados do DICOM"><DicomMetadata study={study}/></Card>}
      {ready && <><Card title="Área ao longo do exame">
        <Text style={s.key}>Artéria · laranja    Veia · azul</Text>
        <AreaChart frames={study.frames} selected={frame}/>
        <Text style={s.label}>Quadro atual · artéria {row.artery} px · veia {row.vein} px · fundo {row.background} px</Text>
      </Card><Card title="Compressibilidade venosa">
        <Text style={s.label}>Revise a mesma veia em um ciclo. Marque o repouso e depois a maior compressão visível.</Text>
        <View style={s.row}><Button disabled={busy||!playable} onPress={()=>freeze(setRest)}>Repouso {rest!=null?'· '+study.frames[rest].index:''}</Button>
        <Button disabled={busy||!playable} onPress={()=>freeze(setPressed)}>Compressão {pressed!=null?'· '+study.frames[pressed].index:''}</Button></View>
        {(rest!=null || pressed!=null) && <View style={{flexDirection:'row',gap:8}}>
          {[['Repouso',rest],['Compressão',pressed]].map(([title,index])=>{
            const selected=index==null?null:study.frames[index];
            return <View key={title} style={{flex:1,gap:4}}><Text style={s.key}>{title}</Text>
              {selected?<><FrameImage row={selected} overlay={overlay} small/>
              <Text style={s.small}>Quadro {selected.index} · {selected.vein} px</Text></>:<Text style={s.small}>A marcar</Text>}
            </View>;
          })}
        </View>}
        {metric.percent!=null?<><Text style={s.metric}>{metric.percent.toFixed(1)}%</Text><Text style={s.label}>Redução da área venosa · {metric.baseline} → {metric.minimum} px</Text></>:<Text style={s.small}>{metric.reason}</Text>}
      </Card><Card title="Relatório e exportação">
        <Text style={s.small}>Resultado experimental. Áreas em pixels da grade de segmentação 320 × 320. Decisão por argmax, sem limiar de confiança.</Text>
        <Text style={s.label}>Os quadros analisados serão salvos com as máscaras de artéria e veia incorporadas à imagem.</Text>
        <Button primary disabled={busy} onPress={exportDicom}>Exportar DICOM com máscaras</Button>
      </Card></>}
    </ScrollView></View>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:'#eff4f2'},header:{backgroundColor:'#123f46',paddingHorizontal:22,paddingTop:22,paddingBottom:20},
  brand:{color:'#fff',fontSize:29,fontWeight:'700',letterSpacing:-0.7},version:{color:'#9ce2cf'},subtitle:{color:'#d7e9e7',marginTop:3,fontSize:15},
  content:{padding:16,gap:14,paddingBottom:46},card:{padding:17,gap:12,borderRadius:14,backgroundColor:'#fff',borderWidth:1,borderColor:'#d4e1de'},
  heading:{fontSize:19,color:'#153d43',fontWeight:'700'},label:{color:'#34585c',lineHeight:21,fontSize:15},
  small:{fontSize:13,lineHeight:19,color:'#4f6669'},row:{flexDirection:'row',gap:8,flexWrap:'wrap',alignItems:'center'},rule:{height:1,backgroundColor:'#dce6e3'},
  button:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:13,borderColor:'#a6c4bf',borderWidth:1,borderRadius:8,backgroundColor:'#f3f9f7'},
  primary:{backgroundColor:'#11695e',borderColor:'#11695e'},btnText:{fontWeight:'600',color:'#1a5953'},white:{color:'#fff'},disabled:{opacity:0.45},pressed:{opacity:0.75},
  notice:{padding:12,backgroundColor:'#def0e7',color:'#235044'},error:{backgroundColor:'#fff0e8',color:'#8e3e20'},
  viewer:{backgroundColor:'#101b1e',alignItems:'center',justifyContent:'center',borderRadius:8,overflow:'hidden',minHeight:100},
  between:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},key:{color:'#36555a',fontSize:13,fontWeight:'600'},
  metric:{fontSize:36,fontWeight:'700',color:'#0d675f'},input:{borderRadius:8,borderWidth:1,borderColor:'#b8cbc7',padding:10,color:'#173b40'},
  track:{width:260,maxWidth:'100%',height:28,justifyContent:'center'},thumb:{position:'absolute',height:14,width:14,borderRadius:7,backgroundColor:'#196d62'},
});
