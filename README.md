# VesselDetector 2.4

**Mobile Ultrasound Vascular Segmentation and Compressibility Analysis**

VesselDetector is a React Native application for Android designed to support vascular ultrasound analysis through deep learning-based semantic segmentation and temporal assessment of vascular compressibility.

The application processes previously acquired ultrasound examinations directly on the mobile device, enabling users to visualize arterial and venous segmentation, evaluate changes in vascular cross-sectional area during compression, and export the processed examination in DICOM format.

The project integrates mobile health (mHealth), artificial intelligence (AI), the Internet of Things (IoT), medical imaging interoperability, and clinical decision support (CDS) concepts.

## 1. Project Objectives

The main objective of VesselDetector is to provide a mobile platform for the quantitative and visual analysis of vascular structures in compression ultrasound examinations.

The application aims to:

- Import ultrasound examinations in DICOM and video formats.
- Perform local vascular segmentation using deep learning.
- Identify arterial and venous structures.
- Visualize segmentation masks throughout the ultrasound sequence.
- Analyze temporal changes in vascular cross-sectional area.
- Estimate venous compressibility.
- Present quantitative results through interactive charts.
- Export processed examinations using the DICOM standard.
- Support research involving mobile artificial intelligence and vascular ultrasound imaging.

## 2. System Architecture

The system is organized into three main components: ultrasound image acquisition, mobile application processing, and artificial intelligence model development.

### 2.1. Ultrasound Acquisition and IoT

Ultrasound examinations are acquired using the Vave Wireless Ultrasound system.

The portable ultrasound probe transmits ultrasound images wirelessly to a mobile device through the manufacturer's application. The acquired examinations can subsequently be exported and imported into VesselDetector for offline processing and analysis.

The current implementation uses file-based integration between the acquisition application and VesselDetector rather than direct communication with the ultrasound probe.

### 2.2. Mobile Application

The mobile application is developed using React Native and native Android components.

It is responsible for examination import, frame extraction, image preprocessing, model inference, segmentation visualization, temporal analysis, and DICOM export.

All image processing and artificial intelligence inference are performed locally on the mobile device.

### 2.3. Artificial Intelligence

The proposed vascular segmentation model is based on a U-Net architecture combined with a ResNet encoder.

U-Net provides an encoder-decoder architecture with skip connections that preserve spatial information, while ResNet uses residual connections to support feature extraction.

The architecture is intended to perform pixel-level classification of ultrasound images into three semantic classes:

- Artery
- Vein
- Background

Model training and evaluation are conducted externally using Python and Google Colab.

The trained model is exported to a mobile-compatible format and imported into the application by the user.

Model weights are not embedded in the application source code or distributed within this repository.

## 3. Processing Pipeline

The application follows the processing workflow illustrated below:

```
Vave Wireless Ultrasound
          |
          v
Ultrasound Acquisition
          |
          v
DICOM / Video Export
          |
          v
VesselDetector Mobile App
          |
          v
Frame Extraction
          |
          v
Image Preprocessing
          |
          v
U-Net + ResNet Segmentation
          |
          v
Artery and Vein Masks
          |
          v
Temporal Vascular Analysis
          |
          v
Compressibility Estimation
          |
          v
Results and Visualization
          |
          v
DICOM Export

```

## 4. Main Features

### 4.1. Examination Import

VesselDetector supports the import of:

- Multiframe DICOM examinations.
- Single-frame DICOM images.
- Ultrasound video files supported by the Android media framework.

For DICOM examinations, the application extracts available acquisition metadata, image dimensions, pixel encoding, frame count, and temporal information.

For conventional videos, the application uses native Android decoding capabilities to extract frames and retrieve presentation timestamps when available.

### 4.2. Local Artificial Intelligence Inference

The application allows users to import an externally trained segmentation model in TensorFlow Lite / LiteRT format (`.tflite`).

The imported model is stored in the application's private storage and validated according to its input and output tensor specifications.

Inference is performed locally on the mobile device, without requiring an external artificial intelligence server or an active internet connection during examination processing.

The separation between the mobile application and the trained model allows compatible model versions to be evaluated and updated independently.

### 4.3. Semantic Segmentation Visualization

The application displays segmentation masks directly over ultrasound images.

The visualization uses the following color representation:

| **Class**  | **Visualization** |
| ---------- | ----------------- |
| Artery     | Orange            |
| Vein       | Blue              |
| Background | Transparent       |

Users can enable or disable segmentation overlays to compare the original ultrasound image with the model-generated segmentation.

The application also displays the number of pixels assigned to each vascular class in the currently selected frame.

### 4.4. Examination Playback

The app encodes the retained frames as a silent H.264 MP4 at 25 frames per second. After segmentation, the overlay switch selects between the original and annotated previews. The native player plays the sequence continuously. The longest preview dimension is limited to 640 pixels. Inference and DICOM export use the retained examination frames.

Available playback and review features include:

- Continuous video playback.
- Manual frame selection.
- Playback pause and restart.
- Segmentation overlay control.
- Original frame index visualization.
- Acquisition timing information when available.

The effective playback rate depends on the mobile device's performance.

Playback uses a fixed interval of 40 ms per retained frame. The area chart uses acquisition timestamps when available, so preview duration can differ from examination duration.

### 4.5. Compression Phase Selection

Users can manually identify two representative phases of the ultrasound examination:

| **Phase**   | **Description**                                        |
| ----------- | ------------------------------------------------------ |
| Rest        | Vascular structure before compression                  |
| Compression | Vascular structure during maximum observed compression |

The application displays the selected ultrasound frames, their original indices, and the corresponding venous areas.

This approach allows the operator to review the examination and select the frames used for quantitative compressibility estimation.

### 4.6. Temporal Vascular Analysis

VesselDetector analyzes the segmented vascular area throughout the processed ultrasound sequence.

The application provides:

- Arterial cross-sectional area in pixels.
- Venous cross-sectional area in pixels.
- Temporal variation of vascular areas.
- Interactive area charts.
- Rest and compression phase measurements.
- Percentage reduction in venous area.

The area chart includes a marker corresponding to the currently selected ultrasound frame.

## 5. Venous Compressibility Estimation

Venous compressibility is estimated through the relative reduction in segmented venous area between the resting and compressed phases.

The compressibility index is calculated as:

```
C = ((A_rest - A_compression) / A_rest) × 100

```

Where:

- `C` is the estimated compressibility percentage.
- `A_rest` is the segmented venous area before compression.
- `A_compression` is the segmented venous area during compression.

For example:

| **Parameter**             | **Value**  |
| ------------------------- | ---------- |
| Resting venous area       | 800 pixels |
| Compressed venous area    | 200 pixels |
| Estimated compressibility | 75%        |

The current implementation calculates vascular areas using segmentation mask pixels and does not perform physical calibration in square millimeters.

Measurements assume that the same target vessel remains visible within a consistent imaging plane, without significant changes in magnification or field of view.

If multiple veins are segmented, their pixel areas are combined.

An empty segmentation mask may represent either vascular collapse or segmentation failure. Therefore, the application considers the measurement indeterminate when the required segmentation information is unavailable.

The calculated compressibility index represents an experimental quantitative measurement and does not independently provide a diagnosis of deep vein thrombosis (DVT).

## 6. Artificial Intelligence Model Integration

### 6.1. Model Architecture

The segmentation architecture proposed for this project combines U-Net and a ResNet encoder.

| **Component**             | **Description**             |
| ------------------------- | --------------------------- |
| Segmentation architecture | U-Net                       |
| Encoder                   | ResNet                      |
| Learning task             | Semantic segmentation       |
| Application               | Vascular ultrasound imaging |
| Target structures         | Artery and vein             |
| Training environment      | Google Colab                |
| Programming language      | Python                      |
| Mobile model format       | TensorFlow Lite / LiteRT    |
| Inference environment     | Android device              |
| Model distribution        | External model import       |

### 6.2. Model Import

To import a trained segmentation model:

1. Train and evaluate the segmentation model in the external training environment.
2. Export the trained model to a compatible `.tflite` format.
3. Transfer the model file to the Android device.
4. Open VesselDetector.
5. Select the model import option.
6. Select the corresponding `.tflite` file.
7. Import an ultrasound examination.
8. Start the segmentation process.

The model remains stored in the application's private storage after import.

### 6.3. Inference Compatibility

The current version of the mobile inference engine expects the following tensor contract.

| **Parameter**         | **Current Application Requirement** |
| --------------------- | ----------------------------------- |
| Input data type       | Float32                             |
| Input tensor shape    | `[1, 320, 320, 1]`                  |
| Input tensor layout   | NHWC                                |
| Color representation  | Grayscale                           |
| Input normalization   | `[0, 1]`                            |
| Image resizing        | Direct bilinear resize to 320 × 320      |
| Preprocessing         | Bilateral filtering followed by CLAHE |
| Output data type      | Float32                             |
| Output tensor shape   | `[1, 320, 320, 3]`                  |
| Output interpretation | Pixel-level class scores            |
| Post-processing       | Pixel-wise Argmax                   |

The current inference engine uses the following output class mapping:

| **Class index** | **Semantic class** |
| --------------- | ------------------ |
| 0               | Background             |
| 1               | Artery               |
| 2               | Vein         |

The app converts each frame to grayscale, applies a bilateral filter (diameter 5, both sigma values 35), and applies CLAHE (clip limit 2.0, tile grid 8 × 8). It then resizes the image to 320 × 320 and divides each intensity by 255. Arterial and venous areas are pixel counts on this 320 × 320 prediction grid.

These specifications describe the current application runtime contract rather than the intrinsic specifications of every U-Net or ResNet-based model.

The exported segmentation model must be verified against these requirements before integration. Models with different input resolutions, channel configurations, normalization procedures, tensor layouts, or class mappings require corresponding adaptations to the inference engine.

### 6.4. Model Validation

Before deploying a newly trained model, its mobile inference results should be compared with the predictions obtained in the original training environment.

Recommended validation procedures include:

- Comparison of segmentation masks.
- Verification of input and output tensor shapes.
- Verification of class mappings.
- Comparison of pixel counts for each class.
- Intersection over Union (IoU) between runtime predictions.
- Verification of image preprocessing consistency.
- Evaluation of inference latency.

Agreement between desktop and mobile predictions verifies runtime consistency. Segmentation accuracy must be evaluated separately using reference annotations.

## 7. DICOM Interoperability

VesselDetector uses the Digital Imaging and Communications in Medicine (DICOM) standard to support medical image import and export.

### 7.1. DICOM Import

The current implementation supports:

- DICOM Part 10 files.
- Ultrasound modality.
- Single-frame and multiframe examinations.
- Monochrome and color images.
- Unsigned 8-bit pixel data.
- JPEG Baseline encapsulated pixel data.
- YBR_FULL_422 color representation.
- Explicit VR Little Endian.
- Implicit VR Little Endian.
- MONOCHROME1 and MONOCHROME2.
- Interleaved RGB pixel data.

JPEG 2000 examinations require transcoding to a supported transfer syntax before import.

### 7.2. DICOM Metadata

When available, the application extracts and displays metadata from the original DICOM examination.

Temporal information is obtained from:

- `FrameTime`
- `FrameTimeVector`

The application preserves original frame indices and available timing information throughout the analysis.

### 7.3. DICOM Export

The processed examination can be exported as a multiframe RGB Secondary Capture DICOM file.

The exported file includes:

- Processed ultrasound frames.
- Segmentation masks embedded in the RGB pixel data.
- Selected rest and compression phases.
- Available acquisition timing information.
- References to original DICOM instances and frames when available.
- Newly generated series and instance identifiers when exporting from an original DICOM examination.

Conventional ultrasound videos can also be processed and exported as DICOM examinations.

Segmentation colors are included in the exported pixel data even when the segmentation overlay is disabled in the application interface.

The current export format is DICOM Secondary Capture. The application does not currently generate separate DICOM Segmentation (SEG) objects.

## 8. Technology Stack

| **Technology**           | **Purpose**                              |
| ------------------------ | ---------------------------------------- |
| React Native             | Mobile application development           |
| JavaScript               | Interface and application logic          |
| Kotlin                   | Native Android integration               |
| Java                     | Native artificial intelligence inference |
| Python                   | Model development and DICOM processing   |
| U-Net                    | Semantic segmentation architecture       |
| ResNet                   | Feature extraction encoder               |
| TensorFlow Lite / LiteRT | Mobile artificial intelligence inference |
| Chaquopy                 | Python integration with Android          |
| Pydicom                  | DICOM processing                         |
| OpenCV                   | Grayscale conversion, filtering and resizing |
| JCodec                   | H.264 review video encoding |
| react-native-video       | Native video playback |
| react-native-svg         | Area chart rendering |
| Pillow                   | Development utilities and Python tests                         |
| Google Colab             | Model training and evaluation            |
| Android SDK              | Native Android functionality             |
| Gradle                   | Android build management                 |
| Hermes                   | JavaScript execution engine              |
| Git                      | Source code version control              |

## 9. Installation and Setup

### 9.1. System Requirements

The current application is designed for Android devices and can be built in a Windows development environment.

| **Component**        | **Required Version** |
| -------------------- | -------------------- |
| Node.js              | 20 or 22             |
| Java Development Kit | JDK 17               |
| React Native         | 0.79.5               |
| Python               | 3.10                 |
| Android SDK Platform | 35                   |
| Android Build Tools  | 35.0.0               |
| Android NDK          | 27.1.12297006        |
| Android device       | Android 9 or later   |

The application supports the following Android architectures:

- `arm64-v8a`
- `x86_64`

### 9.2. Clone the Repository

Open PowerShell and execute:

```
git clone https://github.com/osatoramos-spec/VesselDetector-2.4.git
```

Navigate to the project directory:

```
cd VesselDetector-2.4
```

### 9.3. Configure the Development Environment

Install the following development tools:

- Node.js
- JDK 17
- Android Studio
- Python 3.10

Using the Android Studio SDK Manager, install the required Android SDK, Build Tools, Platform Tools, and NDK versions.

Configure the following environment variables:

```
ANDROID_HOME
JAVA_HOME

```

Add the Android `platform-tools` directory to the system PATH.

Verify the Python installation:

```
py -3.10 --version
```

If Gradle cannot automatically locate Python, configure the Python executable in `android/app/build.gradle`, inside the Chaquopy configuration block.

```
chaquopy {
    defaultConfig {
        buildPython "C:/path/to/python.exe"
    }
}
```

Chaquopy packages the required Python interpreter and dependencies into the Android application.

### 9.4. Install Dependencies

From the project root directory, execute:

```
npm ci
```

### 9.5. Connect an Android Device

Enable Developer Options and USB Debugging on the Android device.

Connect the device to the computer and verify the connection:

```
adb devices
```

### 9.6. Start Metro

Open a PowerShell terminal in the project directory:

```
npm start
```

Keep this terminal running.

### 9.7. Build and Run the Application

Open a second PowerShell terminal in the same project directory:

```
adb reverse tcp:8081 tcp:8081
npm run android
```

The application will be compiled and installed on the connected Android device.

An internet connection is required during the initial build to download development dependencies.

### 9.8. Generate a Debug APK

To generate the Android development APK:

```
cd android
.\gradlew.bat assembleDebug
```

The generated APK will be available at:

```
android/app/build/outputs/apk/debug/app-debug.apk

```

The debug APK uses the Metro development server.

### 9.9. Build and Install the Release APK

From the project root in PowerShell, build the APK and install it on the connected device:

```powershell
cd android
.\gradlew.bat :app:assembleRelease
adb install -r .\app\build\outputs\apk\release\app-release.apk
```

The release APK runs independently of Metro. For installation directly on the phone, copy `app-release.apk` to the device and open it. The supplied Gradle configuration signs local release builds with the development key. Updating an existing installation requires a compatible version code and the same signing identity.

## 10. Application Workflow

To perform a vascular ultrasound analysis:

1. Acquire an ultrasound examination using the ultrasound acquisition system.
2. Export the examination as a DICOM or compatible video file.
3. Open VesselDetector.
4. Import the trained segmentation model.
5. Import the ultrasound examination.
6. Review the original ultrasound frames.
7. Start the segmentation process.
8. Review the arterial and venous segmentation masks.
9. Select the resting phase.
10. Select the compression phase.
11. Review the temporal area chart and compressibility measurement.
12. Export the processed examination in DICOM format.

Examination import and visualization can be performed before importing the artificial intelligence model.

## 11. Processing and Performance

The application processes ultrasound examinations directly on the Android device.

The current implementation includes the following processing characteristics:

| **Parameter**                        | **Specification**           |
| ------------------------------------ | --------------------------- |
| Maximum processed frames             | 160                         |
| Maximum imported DICOM file size     | 64 MiB                      |
| Video frame storage                  | JPEG                        |
| Maximum stored video frame dimension | 1024 pixels                 |
| Inference execution                  | CPU                         |
| Processing strategy                  | Sequential frame processing |
| Target playback rate                 | 25 FPS                      |
| Processing location                  | Local Android device        |

Examinations containing up to 160 frames are processed without temporal subsampling.

For longer examinations, approximately 160 uniformly distributed frames are selected, including the first and last frames.

Short compression events may be missed during temporal subsampling.

Artificial intelligence inference is performed outside the main interface thread to reduce interference with user interaction.

Actual inference latency, memory consumption, and playback performance depend on the hardware characteristics of the mobile device.

DICOM RGB export also requires temporary storage proportional to approximately two copies of the processed RGB sequence.

## 12. Privacy, Security, and Ethics

VesselDetector is designed around local image processing to reduce unnecessary transmission of sensitive medical information.

The current application includes the following privacy-oriented characteristics:

- Local artificial intelligence inference.
- No mandatory external inference server.
- Private storage of imported model files.
- Private cache storage of ultrasound frames and segmentation masks.
- User-controlled examination export.
- Separation between source code and medical datasets.

Imported examinations and generated segmentation masks are stored temporarily in the application's private cache.

Importing a new examination replaces the previous examination after successful import. Users must export their results before replacing an examination or restarting the application.

DICOM examinations and exported files may contain sensitive patient information, including information embedded directly in the image pixels.

Appropriate anonymization, access control, data retention policies, and institutional authorization must be applied when handling real patient examinations.

The project considers the principles of the Brazilian General Data Protection Law (LGPD) and responsible artificial intelligence development. Local processing alone does not guarantee regulatory compliance.

Medical datasets, patient examinations, trained model weights, and sensitive credentials must not be committed to the source code repository.

## 13. Explainability and Clinical Decision Support

The application incorporates visual and quantitative mechanisms intended to improve the interpretability of artificial intelligence outputs.

These mechanisms include:

- Direct visualization of segmentation masks.
- Comparison between original and segmented ultrasound images.
- Visualization of temporal vascular area changes.
- Identification of representative compression phases.
- Presentation of quantitative compressibility measurements.
- Identification of indeterminate measurements.

The operator can review the segmentation results before interpreting the quantitative measurements.

These features support human oversight and provide visual evidence of the processing results. They do not constitute a complete explanation of the neural network's internal decision-making process.

VesselDetector is an experimental clinical decision support and research application. It does not replace professional clinical judgment or established diagnostic procedures.

## 14. Project Structure

```
VesselDetector-2.4/
|
|-- android/
|   |-- app/
|   |-- vessel-inference/
|   |-- gradle/
|
|-- src/
|   |-- AreaChart.js
|   |-- analysis.js
|   |-- DicomMetadata.js
|
|-- tests/
|-- tools/
|
|-- App.js
|-- index.js
|-- app.json
|-- package.json
|-- package-lock.json
|-- metro.config.js
|-- babel.config.js
|-- .gitignore
|-- README.md

```

### Main Components

| **File or Directory**  | **Responsibility**                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------- |
| `App.js`               | Main interface, model import, examination management, review, and export               |
| `src/AreaChart.js`     | Temporal vascular area visualization                                                   |
| `src/analysis.js`      | Compressibility calculation and measurement validation                                 |
| `src/DicomMetadata.js` | DICOM metadata visualization                                                           |
| `VesselModule.kt`      | Android file selection, video processing, DICOM integration, and background processing |
| `ReviewVideo.kt`        | Encodes original and annotated review sequences as MP4 |
| `derived_dicom.py`     | Writes the derived RGB DICOM Secondary Capture |
| `Segmenter.java`       | Mobile artificial intelligence inference                                               |
| `SemanticGrid.java`    | Semantic class processing, segmentation masks, and area calculations                   |
| `VesselPackage.kt`     | Native React Native module registration                                                |
| `dicom_frames.py`      | DICOM frame extraction and acquisition timing                                          |
| `tools/`               | Development, model-related utilities, and synthetic examination generation             |
| `tests/`               | Automated tests                                                                        |

## 15. Testing

### JavaScript Tests

Execute:

```
npm test
```

### Python Tests

Install the required Python dependencies:

```
py -3.10 -m pip install pydicom==3.0.1 Pillow
```

Run the automated tests:

```
py -3.10 -m unittest discover -s tests
```

The tests cover components related to:

- DICOM decoding.
- Frame extraction.
- Temporal subsampling.
- Acquisition metadata.
- Compressibility calculations.
- Indeterminate measurements.
- DICOM export.

Synthetic ultrasound sequences can be generated using the development utilities for testing examination import, playback, frame alignment, and export.

Synthetic geometric examinations are intended for software validation and should not be used as evidence of segmentation model accuracy in clinical ultrasound images.

## 16. Current Limitations

The current version has the following limitations:

- Android-only implementation.
- CPU-based artificial intelligence inference.
- Maximum of 160 processed frames per examination.
- Limited support for DICOM transfer syntaxes.
- Vascular area measurements expressed in pixels rather than square millimeters.
- Manual selection of resting and compression phases.
- No individual vessel tracking when multiple structures of the same class are segmented.
- Temporary examination storage.
- No direct communication with the ultrasound probe.
- No automatic diagnosis of deep vein thrombosis.
- Model compatibility depends on the exported tensor specifications and preprocessing pipeline.

Clinical validation, cross-device generalization, segmentation accuracy, and compressibility measurement reliability require further investigation.

## 17. Future Improvements

Potential future developments include:

- Automatic compression phase detection.
- Individual vascular structure tracking.
- Physical area calibration using DICOM metadata.
- Segmentation uncertainty estimation.
- Hardware-accelerated artificial intelligence inference.
- Support for additional DICOM transfer syntaxes.
- Permanent examination history.
- Structured clinical reports.
- HL7 FHIR interoperability.
- Enhanced data anonymization mechanisms.
- Performance optimization for different mobile devices.
- Evaluation across multiple ultrasound systems.
- Expanded clinical validation.

## 18. Technical References

- U-Net: Convolutional Networks for Biomedical Image Segmentation\
  [https://arxiv.org/abs/1505.04597](https://arxiv.org/abs/1505.04597)
- Deep Residual Learning for Image Recognition\
  [https://arxiv.org/abs/1512.03385](https://arxiv.org/abs/1512.03385)
- React Native Documentation\
  [https://reactnative.dev/docs/getting-started](https://reactnative.dev/docs/getting-started)
- LiteRT Documentation\
  [https://ai.google.dev/edge/litert](https://ai.google.dev/edge/litert)
- DICOM Standard\
  [https://www.dicomstandard.org/current](https://www.dicomstandard.org/current)
- DICOM PS3.5 — Data Structures and Encoding\
  [https://dicom.nema.org/medical/dicom/current/output/chtml/part05/sect_A.4.html](https://dicom.nema.org/medical/dicom/current/output/chtml/part05/sect_A.4.html)
- Chaquopy — Python SDK for Android\
  [https://chaquo.com/chaquopy/doc/16.1/android.html](https://chaquo.com/chaquopy/doc/16.1/android.html)
- Pydicom Documentation\
  [https://pydicom.github.io/](https://pydicom.github.io/)
- Vave Health\
  [https://www.vavehealth.com/](https://www.vavehealth.com/)

## 19. Project Status

**Version:** 2.4.0

**Platform:** Android

**Development framework:** React Native

**Artificial intelligence architecture:** U-Net + ResNet

**Application category:** Mobile Health, Artificial Intelligence, Medical Imaging, and Clinical Decision Support.

**Intended use:** Academic research and experimental vascular ultrasound analysis.

**Dataset**: [https://drive.google.com/drive/folders/1c2ZbBtHj_TQTWAoRQRU3M3uB7Z2sdNiA?usp=sharing](https://drive.google.com/drive/folders/1c2ZbBtHj_TQTWAoRQRU3M3uB7Z2sdNiA?usp=sharing)

## **Model**: [https://drive.google.com/file/d/1d3Hrz-Nhb6MJ41fvg9qQ0C9Kd6eOsUiG/view?usp=sharing](https://drive.google.com/file/d/1d3Hrz-Nhb6MJ41fvg9qQ0C9Kd6eOsUiG/view?usp=sharing)

VesselDetector is an academic research project intended to investigate the integration of portable ultrasound acquisition, mobile deep learning, medical imaging interoperability, and quantitative vascular analysis.

The application is not intended to provide autonomous medical diagnoses and should not be used as a replacement for qualified healthcare professionals.