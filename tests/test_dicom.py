import json
from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image
import pydicom
from pydicom.uid import ExplicitVRLittleEndian

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "android/app/src/main/python"))
from dicom_frames import extract, sample_indices


class ReaderTest(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.example = ROOT / "examples/phantom.dcm"

    def test_baseline(self):
        manifest = json.loads(extract(self.example, self.folder.name))
        self.assertEqual(len(manifest['frames']), 21)
        self.assertEqual(manifest['frames'][-1]['ms'], 2000)
        for row in manifest['frames']:
            with Image.open(row['path']) as im:
                im.load()
                self.assertEqual(im.size, (192,144))

    def test_source_intervals_and_metadata_survive_sampling(self):
        ds = pydicom.dcmread(self.example)
        del ds.FrameTime
        ds.Manufacturer = "Phantom Lab"
        ds.FrameTimeVector = [0] + [20, 50] * 10
        path = Path(self.folder.name) / "variable.dcm"
        ds.save_as(path, enforce_file_format=True)
        result = json.loads(extract(path, self.folder.name, limit=3))
        self.assertEqual(result["metadata"]["Manufacturer"], "Phantom Lab")
        self.assertNotIn("FrameTime", result["metadata"])
        self.assertNotIn("sourceIntervalMs", result["frames"][0])
        self.assertEqual(result["frames"][1]["ms"], 350)
        self.assertEqual(result["frames"][1]["sourceIntervalMs"], 50)

    def test_raw(self):
        ds = pydicom.dcmread(self.example)
        ds.file_meta.TransferSyntaxUID = ExplicitVRLittleEndian
        ds.Rows, ds.Columns, ds.SamplesPerPixel = 2, 2, 1
        ds.PhotometricInterpretation = "MONOCHROME1"
        ds.NumberOfFrames = 2
        del ds.FrameTime
        ds.PixelData = bytes([0,50,100,255])*2
        ds['PixelData'].is_undefined_length = False
        path = Path(self.folder.name) / 'raw.dcm'
        ds.save_as(path, enforce_file_format=True)
        frames = json.loads(extract(path, self.folder.name))['frames']
        self.assertIsNone(frames[0]['ms'])
        with Image.open(frames[1]['path']) as im:
            self.assertEqual(im.getpixel((0,0)),255)
            self.assertEqual(im.getpixel((1,1)),0)

    def test_sampling(self):
        result = sample_indices(161,160)
        self.assertEqual((result[0], result[-1],len(set(result))), (0,160,160))
