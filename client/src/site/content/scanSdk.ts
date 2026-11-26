export const scanSdk = {
  visual: 'scanner',
  category: 'ANDROID · ON-DEVICE VISION',
  title: ['Quét nhiều hộp sản phẩm trong một lần chụp.', 'Scan multiple product boxes in one capture.'],
  intro: ['SDK Android giúp ứng dụng bán lẻ nhận diện nhiều hộp sản phẩm, đọc barcode và trả về Serial Number (SN) cùng Product ID (PID).', 'An Android SDK for retailers that detects multiple product boxes, reads barcodes and returns a Serial Number (SN) and Product ID (PID) for each box.'],
  contribution: ['Mình phụ trách SDK Android từ giao diện camera, xử lý ảnh và tích hợp hai model của team AI đến kết nối backend và phát hành thư viện cho team sản phẩm.', 'I built the SDK end to end, from the camera UI, image processing and integration of two AI-team models to backend integration and release for the product team.'],
  tech: ['Kotlin', 'CameraX', 'TensorFlow Lite', 'ML Kit', 'Gradle', 'Maven'],
} as const;

export const scanDetails = [
  ['CameraX ImageAnalysis chuẩn bị frame và xử lý rotation.', 'CameraX ImageAnalysis prepares frames and handles rotation.'],
  ['Hai model TensorFlow Lite do AI team cung cấp nhận diện hộp sản phẩm và vùng barcode khi người dùng nhấn Scan.', 'Two TensorFlow Lite models supplied by the AI team detect product boxes and barcode regions when the user presses Scan.'],
  ['Google ML Kit giải mã barcode. AI backend hỗ trợ xác định SN, còn logic nghiệp vụ phân loại PID.', 'Google ML Kit decodes barcodes. The AI backend helps identify serial numbers, and business rules classify product IDs.'],
  ['Đóng gói AAR và phát hành phiên bản qua kho Maven riêng trên Repsy.', 'Packaged the AAR and published versioned releases through private Repsy Maven.'],
] as const;
