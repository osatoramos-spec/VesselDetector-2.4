import React from 'react';
import Svg, {Line, Polyline, Text as Label} from 'react-native-svg';

export default function AreaChart({frames, selected}) {
  const max = Math.max(1,...frames.flatMap(f => [f.artery,f.vein]));
  const timed = frames.every(f=>Number.isFinite(f.ms)) && frames.length>1;
  const coord = f => timed ? f.ms/1000 : f.index;
  const start = coord(frames[0]), end = coord(frames[frames.length-1]);
  const x = f => 49 + 247*(coord(f)-start)/Math.max(0.000001,end-start);
  const y = area => 100-78*area/max;
  return <Svg height={134} width="100%" viewBox="0 0 312 134" accessibilityLabel="Área das máscaras por quadro">
    {[0,0.5,1].map(frac=><React.Fragment key={frac}>
      <Line x1="49" x2="296" y1={y(max*frac)} y2={y(max*frac)} stroke="#c9d7d7"/>
      <Label x="44" y={y(max*frac)+4} textAnchor="end" fontSize="10" fill="#45636a">{Math.round(max*frac)}</Label>
    </React.Fragment>)}
    {['artery','vein'].map((key,i)=><Polyline key={key} points={frames.map(f=>x(f)+','+y(f[key])).join(' ')} fill="none" stroke={['#b4551f','#147ead'][i]} strokeWidth="2"/>)}
    <Line x1={x(frames[selected])} x2={x(frames[selected])} y1="18" y2="100" stroke="#173c43" strokeDasharray="3 3"/>
    <Label x="4" y="12" fontSize="10">Área (px)</Label>
    <Label x="49" y="117" fontSize="10">{start}</Label>
    <Label x="296" y="117" textAnchor="end" fontSize="10">{Number(end.toFixed(2))}</Label>
    <Label x="172" y="130" textAnchor="middle" fontSize="10">{timed?'Tempo (s)':'Quadro de origem'}</Label>
  </Svg>;
}
