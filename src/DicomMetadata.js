import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Svg, {Circle, Line, Polyline, Text as Label} from 'react-native-svg';

const fields = {
  StudyDate:'Data do estudo', StudyDescription:'Estudo', SeriesDescription:'Série',
  Modality:'Modalidade', Manufacturer:'Fabricante', ManufacturerModelName:'Modelo',
  TransducerData:'Transdutor', Rows:'Linhas', Columns:'Colunas', NumberOfFrames:'Quadros de origem',
  PhotometricInterpretation:'Fotometria', BitsStored:'Bits armazenados', CineRate:'Taxa cine (fps)',
  FrameTime:'Intervalo nominal (ms)', PixelSpacing:'Espaçamento dos pixels (mm)',
  TransferSyntaxUID:'UID da sintaxe de transferência',
};

function IntervalChart({frames}) {
  const points = frames.filter(f => Number.isFinite(f.sourceIntervalMs));
  if (!points.length) return null;
  const first = points[0].index, last = points[points.length-1].index;
  const peak = Math.max(...points.map(f=>f.sourceIntervalMs));
  const x = f => first===last ? 170 : 48+246*(f.index-first)/(last-first);
  const y = f => 78-53*f.sourceIntervalMs/Math.max(peak,0.001);
  return <View><Text style={s.heading}>Intervalo entre quadros de origem (ms)</Text>
    <Svg width="100%" height={108} viewBox="0 0 310 108" accessibilityLabel={'Intervalo máximo de '+Number(peak.toFixed(2))+' milissegundos'}>
      <Line x1="48" y1="25" x2="294" y2="25" stroke="#cedcda"/>
      <Line x1="48" y1="78" x2="294" y2="78" stroke="#cedcda"/>
      <Label x="43" y="29" textAnchor="end" fontSize="11">{Number(peak.toFixed(2))}</Label>
      <Label x="43" y="81" textAnchor="end" fontSize="11">0</Label>
      {points.length===1 ? <Circle cx={x(points[0])} cy={y(points[0])} r="3" fill="#11695e"/> :
        <Polyline points={points.map(f=>x(f)+','+y(f)).join(' ')} fill="none" stroke="#11695e" strokeWidth="2"/>}
      <Label x={x(points[0])} y="99" textAnchor="middle" fontSize="11">{first}</Label>
      {last!==first && <Label x="294" y="99" textAnchor="end" fontSize="11">{last}</Label>}
    </Svg><Text style={s.detail}>Eixo horizontal em quadros de origem (índice inicial 0).</Text>
  </View>;
}

function DicomMetadata({study}) {
  return <View style={s.list}>
    {Object.entries(fields).filter(([key])=>study.metadata[key]).map(([key,label])=>
      <View key={key} style={s.row}><Text style={s.heading}>{label}</Text>
        <Text selectable style={s.value}>{study.metadata[key]}</Text></View>)}
    <IntervalChart frames={study.frames}/>
  </View>;
}
export default React.memo(DicomMetadata);

const s=StyleSheet.create({
  list:{gap:8}, row:{flexDirection:'row',gap:12}, heading:{flexShrink:1,fontWeight:'600',color:'#244b50'},
  value:{flex:1,textAlign:'right',color:'#34585c'},detail:{fontSize:12,color:'#4f6669'},
});
