"""Decode selected DICOM Part 10 ultrasound frames into a private study folder."""
import json
import math
import struct
import zlib
from pathlib import Path

import pydicom
from pydicom.encaps import generate_frames
from pydicom.uid import ExplicitVRLittleEndian, ImplicitVRLittleEndian, JPEGBaseline8Bit


def sample_indices(total, limit):
    if total <= limit:
        return list(range(total))
    return [round(i * (total - 1) / (limit - 1)) for i in range(limit)]


def png(data, w, h, channels):
    def chunk(tag, payload):
        return (struct.pack(">I", len(payload)) + tag + payload
                + struct.pack(">I", zlib.crc32(tag + payload)))
    stride = w * channels
    rows = b"".join(b"\x00" + data[i:i+stride] for i in range(0, len(data), stride))
    header = struct.pack(">IIBBBBB", w, h, 8, 2 if channels == 3 else 0, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b"")


def timestamps(ds, count):
    vector = getattr(ds, "FrameTimeVector", None)
    if vector is not None and count > 1:
        try:
            values = list(map(float, vector))
            if len(values) == count and values[0] == 0 and all(math.isfinite(x) and x > 0 for x in values[1:]):
                from itertools import accumulate
                return list(accumulate(values))
        except (TypeError, ValueError):
            pass
    try:
        dt = float(ds.get("FrameTime") or 0)
    except (TypeError, ValueError):
        dt = 0
    return [i * dt for i in range(count)] if math.isfinite(dt) and dt > 0 else [None] * count


def extract(source, folder, limit=160):
    ds = pydicom.dcmread(source)
    if str(ds.get("Modality", "")) != "US":
        raise ValueError("Selecione um objeto DICOM de ultrassom (US).")
    syntax = ds.file_meta.TransferSyntaxUID
    jpeg = syntax == JPEGBaseline8Bit
    if not jpeg and syntax not in (ExplicitVRLittleEndian, ImplicitVRLittleEndian):
        raise ValueError(f"Sintaxe DICOM sem suporte: {syntax}")
    count = int(ds.get("NumberOfFrames", 1))
    h, w, ch = int(ds.Rows), int(ds.Columns), int(ds.SamplesPerPixel)
    if not (1 <= count <= 100000 and 0 < h*w <= 4096*4096 and ds.BitsAllocated == ds.BitsStored == 8 and ds.PixelRepresentation == 0):
        raise ValueError("Dimensões ou profundidade DICOM incompatíveis.")
    photo = ds.PhotometricInterpretation
    if (ch, photo) not in [(1, "MONOCHROME2"), (1, "MONOCHROME1"), (3, "RGB"), (3, "YBR_FULL_422"), (3, "YBR_FULL")]:
        raise ValueError("Fotometria DICOM incompatível.")
    if jpeg and photo == "MONOCHROME1":
        raise ValueError("MONOCHROME1 comprimido sem suporte.")
    if not jpeg and ch == 3 and (photo != "RGB" or ds.PlanarConfiguration != 0):
        raise ValueError("DICOM colorido bruto requer RGB intercalado.")
    indices = set(sample_indices(count, limit))
    times = timestamps(ds, count)
    pixels = ds.PixelData
    stride = h*w*ch
    if not jpeg and len(pixels) not in (stride*count, stride*count + (stride*count)%2):
        raise ValueError("Tamanho de PixelData inconsistente.")
    frames = generate_frames(pixels, number_of_frames=count) if jpeg else (memoryview(pixels)[i*stride:(i+1)*stride] for i in range(count))
    result = []
    seen = 0
    for i, raw in enumerate(frames):
        seen += 1
        if i not in indices:
            continue
        path = Path(folder) / f"source-{i}.{'jpg' if jpeg else 'png'}"
        if jpeg:
            path.write_bytes(raw)
        else:
            data = bytes(raw)
            if photo == "MONOCHROME1":
                data = bytes(255-x for x in data)
            path.write_bytes(png(data, w, h, ch))
        row = dict(index=i, ms=times[i], path=str(path), width=w, height=h)
        if i > 0 and times[i] is not None:
            row["sourceIntervalMs"] = times[i] - times[i-1]
        result.append(row)
    if seen != count:
        raise ValueError("Número de quadros inconsistente com PixelData.")
    # Keep linkage for the derived series inside the study's private cache.
    keys = ("SOPClassUID","SOPInstanceUID","StudyInstanceUID","PatientName","PatientID",
            "PatientBirthDate","PatientSex","StudyDate","StudyTime","StudyID","AccessionNumber",
            "ReferringPhysicianName","LossyImageCompression")
    context = {key:str(ds.get(key,"")) for key in keys}
    if jpeg:
        context["LossyImageCompression"] = "01"
    (Path(folder)/"origin.json").write_text(json.dumps(context),encoding="utf-8")
    fields = ("StudyDate", "StudyDescription", "SeriesDescription", "Modality", "Manufacturer",
              "ManufacturerModelName", "TransducerData", "Rows", "Columns", "NumberOfFrames",
              "PhotometricInterpretation", "BitsStored", "CineRate", "FrameTime", "PixelSpacing")
    metadata = {key: str(ds[key].value) for key in fields if key in ds and not ds[key].is_empty}
    metadata["TransferSyntaxUID"] = str(syntax)
    return json.dumps(dict(total=count, frames=result, metadata=metadata), allow_nan=False)
