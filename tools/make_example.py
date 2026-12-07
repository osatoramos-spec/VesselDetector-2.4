"""Small synthetic Part 10 multi-frame study with no patient data."""
import io
from pathlib import Path
from PIL import Image, ImageDraw
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.uid import generate_uid, UltrasoundMultiFrameImageStorage, JPEGBaseline8Bit
from pydicom.encaps import encapsulate


def generate(path):
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = UltrasoundMultiFrameImageStorage
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = JPEGBaseline8Bit
    ds = FileDataset(str(path), {}, file_meta=meta, preamble=bytes(128))
    ds.SOPClassUID = meta.MediaStorageSOPClassUID
    ds.SOPInstanceUID = meta.MediaStorageSOPInstanceUID
    ds.Modality, ds.SeriesDescription = "US", "Synthetic geometry for import tests"
    ds.StudyInstanceUID, ds.SeriesInstanceUID = generate_uid(), generate_uid()
    ds.Rows, ds.Columns, ds.SamplesPerPixel = 144, 192, 3
    ds.BitsAllocated = ds.BitsStored = 8
    ds.HighBit, ds.PixelRepresentation, ds.PlanarConfiguration = 7, 0, 0
    ds.PhotometricInterpretation = "YBR_FULL_422"
    ds.NumberOfFrames, ds.FrameTime = 21, 100
    ds.FrameIncrementPointer = [0x00181063]
    frames = []
    for i in range(ds.NumberOfFrames):
        image = Image.new("RGB", (ds.Columns, ds.Rows), (135,135,135))
        draw = ImageDraw.Draw(image)
        draw.ellipse((32,52,70,88), fill=(61,61,61))
        radius = 22 - 2*(10-abs(10-i))
        draw.ellipse((87,72-radius,153,72+radius), fill=(25,25,25))
        buffer = io.BytesIO()
        image.save(buffer, "JPEG", quality=90, subsampling=1)
        frames.append(buffer.getvalue())
    ds.PixelData = encapsulate(frames)
    ds["PixelData"].is_undefined_length = True
    ds.save_as(path, enforce_file_format=True)


if __name__ == "__main__":
    generate(Path(__file__).resolve().parents[1] / "examples" / "phantom.dcm")
