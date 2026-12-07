"""Encode interleaved RGB frames into a derived multiframe Secondary Capture."""
import json
from datetime import datetime
from pathlib import Path
from pydicom.dataset import Dataset, FileDataset, FileMetaDataset
from pydicom.uid import ExplicitVRLittleEndian, MultiFrameTrueColorSecondaryCaptureImageStorage, generate_uid


def write(output, raw, manifest, width, height, rest, pressed):
    study = json.loads(manifest)
    frames = study["frames"]
    if Path(raw).stat().st_size != len(frames)*width*height*3:
        raise ValueError("Comprimento dos quadros RGB inconsistente.")
    origin_path = Path(frames[0]["path"]).parent / "origin.json"
    origin = json.loads(origin_path.read_text(encoding="utf-8")) if origin_path.exists() else {}
    meta = FileMetaDataset()
    meta.MediaStorageSOPClassUID = MultiFrameTrueColorSecondaryCaptureImageStorage
    meta.MediaStorageSOPInstanceUID = generate_uid()
    meta.TransferSyntaxUID = ExplicitVRLittleEndian
    ds = FileDataset(output, {}, file_meta=meta, preamble=bytes(128))
    ds.SpecificCharacterSet = "ISO_IR 192"
    for key in ("PatientName","PatientID","PatientBirthDate","PatientSex","StudyDate","StudyTime",
                "StudyID","AccessionNumber","ReferringPhysicianName"):
        setattr(ds,key,origin.get(key,""))
    ds.SOPClassUID, ds.SOPInstanceUID = meta.MediaStorageSOPClassUID, meta.MediaStorageSOPInstanceUID
    ds.StudyInstanceUID = origin.get("StudyInstanceUID") or generate_uid()
    ds.SeriesInstanceUID = generate_uid()
    ds.SeriesNumber, ds.InstanceNumber = 1, 1
    ds.Modality, ds.ConversionType = "OT","WSD"
    ds.Manufacturer = "VesselDetector"
    ds.SeriesDescription = "Vascular segmentation overlay"
    ds.ImageType = ["DERIVED","SECONDARY"]
    ds.DerivationDescription = "Segmentation model; artery orange, vein blue; SHA-256 "+study["model"]
    ds.PatientOrientation = ""
    ds.BurnedInAnnotation = "YES"
    ds.LossyImageCompression = origin.get("LossyImageCompression") or ("01" if study["kind"] != "DICOM" else "00")
    now = datetime.now()
    ds.ContentDate, ds.ContentTime = now.strftime("%Y%m%d"), now.strftime("%H%M%S")
    ds.Rows, ds.Columns = height, width
    ds.NumberOfFrames = len(frames)
    ds.PhotometricInterpretation, ds.SamplesPerPixel, ds.PlanarConfiguration = "RGB",3,0
    ds.BitsAllocated = ds.BitsStored = 8
    ds.HighBit, ds.PixelRepresentation = 7,0
    ds.PresentationLUTShape = "IDENTITY"
    ds.FrameLabelVector = [f"F{f['index']}"+(" rest" if i==rest else "")+(" comp" if i==pressed else "") for i,f in enumerate(frames)]
    times = [f.get("ms") for f in frames]
    if len(times)>1 and all(t is not None for t in times) and all(b>a for a,b in zip(times,times[1:])):
        ds.FrameTimeVector = ["0"]+[format(b-a,".9g") for a,b in zip(times,times[1:])]
        ds.FrameIncrementPointer = 0x00181065
    else:
        ds.FrameIncrementPointer = 0x00182002
    ds.RecommendedDisplayFrameRate = 25
    if origin.get("SOPClassUID") and origin.get("SOPInstanceUID"):
        ref = Dataset()
        ref.ReferencedSOPClassUID,ref.ReferencedSOPInstanceUID = origin["SOPClassUID"],origin["SOPInstanceUID"]
        if study["total"]>1:
            ref.ReferencedFrameNumber = [f["index"]+1 for f in frames]
        ds.SourceImageSequence = [ref]
    if Path(raw).stat().st_size % 2:
        with open(raw,"ab") as stream:
            stream.write(bytes(1))
    with open(raw,"rb") as stream:
        ds.add_new(0x7fe00010,"OB",stream)
        ds.save_as(output,enforce_file_format=True)
