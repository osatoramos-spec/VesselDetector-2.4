import json
import sys
import tempfile
import unittest
from pathlib import Path

import pydicom
from pydicom.uid import MultiFrameTrueColorSecondaryCaptureImageStorage
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/"android/app/src/main/python"))
from derived_dicom import write
from dicom_frames import extract


class DerivedTest(unittest.TestCase):
    def test_export(self):
        with tempfile.TemporaryDirectory() as tmp:
            src=ROOT/"examples/phantom.dcm"
            original=pydicom.dcmread(src)
            meta=json.loads(extract(src,tmp))
            meta.update(kind="DICOM",model="a"*64)
            meta["frames"] = meta["frames"][::3]
            raw=Path(tmp)/"sample.rgb"
            rgb=bytes([245,151,83,54,182,244])*len(meta["frames"])
            raw.write_bytes(rgb)
            dest=Path(tmp)/"out.dcm"
            write(str(dest),str(raw),json.dumps(meta),2,1,0,1)
            ds=pydicom.dcmread(dest)
            self.assertEqual(ds.PixelData,rgb)
            self.assertEqual(ds.SOPClassUID,MultiFrameTrueColorSecondaryCaptureImageStorage)
            self.assertEqual(ds.StudyInstanceUID,original.StudyInstanceUID)
            self.assertNotEqual(ds.SeriesInstanceUID,original.SeriesInstanceUID)
            self.assertEqual(ds.SourceImageSequence[0].ReferencedFrameNumber,[f["index"]+1 for f in meta["frames"]])
            self.assertIn("comp",ds.FrameLabelVector[1])
            self.assertEqual(float(ds.FrameTimeVector[1]),300)
            self.assertEqual(ds.NumberOfFrames,7)
            # A single RGB pixel needs one padding byte. Video may lack a timestamp.
            (Path(tmp)/"origin.json").unlink()
            meta.update(kind="Vídeo",frames=[{"index":0,"path":str(raw),"ms":None}])
            raw.write_bytes(bytes([9,8,7]))
            write(str(dest),str(raw),json.dumps(meta),1,1,-1,-1)
            ds=pydicom.dcmread(dest)
            self.assertEqual(ds.PixelData,bytes([9,8,7,0]))
            self.assertNotIn("SourceImageSequence",ds)
