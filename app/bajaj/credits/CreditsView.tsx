'use client';
import { Card } from '@/components/ui';
import { BTitle } from '@/components/bajaj/bits';
import { allCredits, modelAsset, FAMILY_LABELS } from '@/lib/bajaj/modelAssets';

const thumbFor = (source: string) => {
  const fam = Object.values(FAMILY_LABELS).find(k => modelAsset(k).credit.source === source);
  return fam ? modelAsset(fam).thumb : null;
};

export default function CreditsView() {
  const rows = allCredits();
  const photos = rows.filter(r => r.credit.what === 'Photo'), models = rows.filter(r => r.credit.what !== 'Photo');
  const Table = ({ list, kind }: { list: typeof rows; kind: 'photo' | '3d' }) => <div className="overflow-x-auto">
    <table className="w-full text-[13px] table-fixed min-w-[860px]">
      <colgroup>{kind === 'photo' && <col style={{ width: 84 }} />}<col style={{ width: 250 }} /><col style={{ width: 170 }} /><col style={{ width: 120 }} /><col /><col style={{ width: 230 }} /></colgroup>
      <thead><tr className="border-b border-line text-left">{[...(kind === 'photo' ? [''] : []), kind === 'photo' ? 'Photo' : 'Model', 'Author', 'Licence', 'Used for', 'Changes'].map((h, i) => <th key={i} className="lbl !text-[11px] font-normal py-2.5 px-3 first:pl-4">{h}</th>)}</tr></thead>
      <tbody>{list.map(({ credit: c, usedFor }) => { const t = kind === 'photo' ? thumbFor(c.source) : null; return <tr key={c.source} className="border-b border-line last:border-0 align-top">
        {kind === 'photo' && <td className="py-2.5 px-3 pl-4">{t && <img src={t} alt="" width={60} height={40} loading="lazy" className="w-[60px] h-[40px] rounded-md object-cover bg-mist" />}</td>}
        <td className="py-2.5 px-3 first:pl-4"><a href={c.source} target="_blank" rel="noopener noreferrer" className="font-semibold text-navy hover:underline break-words">{c.title}</a></td>
        <td className="py-2.5 px-3 break-words">{c.author}</td>
        <td className="py-2.5 px-3"><a href={c.licenseUrl} target="_blank" rel="noopener noreferrer license" className="inline-flex items-center h-[22px] px-2 rounded-full bg-mist text-navy text-[11.5px] font-bold hover:bg-pale/40 whitespace-nowrap">{c.license}</a></td>
        <td className="py-2.5 px-3 text-ink">{usedFor.join(', ')}</td>
        <td className="py-2.5 px-3 text-mute text-[12.5px]">{c.changes}</td>
      </tr>; })}</tbody>
    </table>
  </div>;
  return <div>
    <BTitle title="Credits" sub="Every photo and 3D model in this workspace, its author and licence" scope={false} />
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
      <Card><div className="lbl">Photos</div><div className="font-bold text-[24px] mt-1 tabular-nums">{photos.length}</div><p className="text-[12.5px] text-mute mt-1">Wikimedia Commons; licence checked per file</p></Card>
      <Card><div className="lbl">3D models</div><div className="font-bold text-[24px] mt-1 tabular-nums">{models.length}</div><p className="text-[12.5px] text-mute mt-1">Sketchfab (CC BY 4.0) and Poly Pizza (CC0)</p></Card>
      <Card><div className="lbl">How to read this</div><p className="text-[12.5px] text-ink mt-1 leading-relaxed">Where no free image of an exact model exists, the closest sibling is shown and labelled on the model page. Adapted CC BY-SA images remain under CC BY-SA.</p></Card>
    </div>
    <Card title="Photos" className="!p-0 overflow-hidden [&>header]:px-5 [&>header]:pt-5 [&>header]:mb-3"><Table list={photos} kind="photo" /></Card>
    <Card title="3D models" className="mt-4 !p-0 overflow-hidden [&>header]:px-5 [&>header]:pt-5 [&>header]:mb-3"><Table list={models} kind="3d" /></Card>
    <p className="text-[12px] text-mute mt-4">The 3D container, crates and packing frames are modelled in-house to ISO 668 / ISO 6346 dimensions and markings. Studio lighting is generated in the browser; no third-party HDRI is used.</p>
  </div>;
}
