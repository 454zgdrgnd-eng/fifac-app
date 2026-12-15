import AVFoundation
import CoreImage
import ExpoModulesCore
import PDFKit
import UIKit
import Vision

/// Erreurs renvoyées à JavaScript (le JS garde alors la photo d'origine).
enum SubjectLiftError: Error {
  case unsupported
  case unreadable
  case noSubject
  case renderFailed
}

/// Détoure le sujet d'une photo (comme « Copier le sujet » dans Photos) et renvoie un PNG à fond transparent ;
/// transforme aussi une une en PDF en images, page par page.
public class SubjectLiftModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SubjectLift")

    Function("isAvailable") { () -> Bool in
      if #available(iOS 17.0, *) {
        return true
      }
      return false
    }

    AsyncFunction("liftAsync") { (uri: String) throws -> String in
      guard #available(iOS 17.0, *) else {
        throw SubjectLiftError.unsupported
      }
      let url = URL(string: uri) ?? URL(fileURLWithPath: uri)
      guard let input = CIImage(contentsOf: url, options: [.applyOrientationProperty: true]) else {
        throw SubjectLiftError.unreadable
      }

      // Photo réduite à 1400 px de côté au plus : assez net pour une carte, et un PNG léger à envoyer.
      let longest = max(input.extent.width, input.extent.height)
      let source = longest > 1400 ? input.transformed(by: CGAffineTransform(scaleX: 1400 / longest, y: 1400 / longest)) : input

      let request = VNGenerateForegroundInstanceMaskRequest()
      let handler = VNImageRequestHandler(ciImage: source, options: [:])
      try handler.perform([request])
      guard let observation = request.results?.first, !observation.allInstances.isEmpty else {
        throw SubjectLiftError.noSubject
      }

      let buffer = try observation.generateMaskedImage(
        ofInstances: observation.allInstances,
        from: handler,
        croppedToInstancesExtent: false
      )
      let masked = CIImage(cvPixelBuffer: buffer)
      let context = CIContext()
      guard let full = context.createCGImage(masked, from: masked.extent) else {
        throw SubjectLiftError.renderFailed
      }
      // Recadré sur le joueur (marges transparentes retirées) : il remplit la carte et le petit rond
      let cgImage = trimTransparent(full) ?? full
      guard let data = UIImage(cgImage: cgImage).pngData() else {
        throw SubjectLiftError.renderFailed
      }

      let output = FileManager.default.temporaryDirectory
        .appendingPathComponent("fifac-lift-\(UUID().uuidString).png")
      try data.write(to: output)
      return output.absoluteString
    }

    /// Photo déjà détourée : retire les marges transparentes autour du joueur.
    AsyncFunction("trimAsync") { (uri: String) throws -> String in
      let url = URL(string: uri) ?? URL(fileURLWithPath: uri)
      guard let raw = try? Data(contentsOf: url), let image = UIImage(data: raw), let cg = image.cgImage else {
        throw SubjectLiftError.unreadable
      }
      guard let trimmed = trimTransparent(cg), let data = UIImage(cgImage: trimmed).pngData() else {
        throw SubjectLiftError.noSubject
      }
      let output = FileManager.default.temporaryDirectory
        .appendingPathComponent("fifac-trim-\(UUID().uuidString).png")
      try data.write(to: output)
      return output.absoluteString
    }

    /// Une du Journal en PDF : chaque page devient une image JPEG (largeur donnée en pixels),
    /// pour l'afficher page après page comme les autres unes.
    AsyncFunction("renderPdfAsync") { (uri: String, width: Double) throws -> [String] in
      let url = URL(string: uri) ?? URL(fileURLWithPath: uri)
      guard let doc = PDFDocument(url: url), doc.pageCount > 0 else {
        throw SubjectLiftError.unreadable
      }
      let stamp = UUID().uuidString
      var files: [String] = []
      for i in 0..<doc.pageCount {
        guard let page = doc.page(at: i) else { continue }
        let box = page.bounds(for: .mediaBox)
        let rotated = abs(page.rotation) % 180 == 90
        let pageW = rotated ? box.height : box.width
        let pageH = rotated ? box.width : box.height
        guard pageW > 0, pageH > 0 else { continue }
        let scale = CGFloat(width) / pageW
        let size = CGSize(width: (pageW * scale).rounded(), height: (pageH * scale).rounded())

        let image: UIImage
        if rotated || page.rotation != 0 {
          // Page tournée : PDFKit s'occupe de la rotation
          image = page.thumbnail(of: CGSize(width: size.width / UIScreen.main.scale, height: size.height / UIScreen.main.scale), for: .mediaBox)
        } else {
          let format = UIGraphicsImageRendererFormat()
          format.scale = 1
          format.opaque = true
          image = UIGraphicsImageRenderer(size: size, format: format).image { ctx in
            UIColor.white.setFill()
            ctx.fill(CGRect(origin: .zero, size: size))
            let cg = ctx.cgContext
            cg.translateBy(x: 0, y: size.height)
            cg.scaleBy(x: scale, y: -scale)
            cg.translateBy(x: -box.minX, y: -box.minY)
            page.draw(with: .mediaBox, to: cg)
          }
        }
        guard let data = image.jpegData(compressionQuality: 0.85) else {
          throw SubjectLiftError.renderFailed
        }
        let output = FileManager.default.temporaryDirectory
          .appendingPathComponent("fifac-une-\(stamp)-\(i + 1).jpg")
        try data.write(to: output)
        files.append(output.absoluteString)
      }
      if files.isEmpty {
        throw SubjectLiftError.renderFailed
      }
      return files
    }

    /// Vidéo réduite avant l'envoi : 720p au plus, débit vidéo limité (et réduit si la vidéo est longue,
    /// pour tenir sous maxBytes). Renvoie la vidéo d'origine si elle est déjà assez légère.
    AsyncFunction("compressVideoAsync") { (uri: String, maxSize: Double, bitrate: Double, maxBytes: Double, promise: Promise) in
      let url = URL(string: uri) ?? URL(fileURLWithPath: uri)
      DispatchQueue.global(qos: .userInitiated).async {
        do {
          let output = try compressVideo(url: url, maxSize: CGFloat(maxSize), bitrate: Int(bitrate), maxBytes: maxBytes)
          promise.resolve(output.absoluteString)
        } catch {
          promise.reject("ERR_VIDEO_COMPRESS", "\(error)")
        }
      }
    }
  }
}

/// Coupe les bords transparents d'une image (avec une petite marge). Nil si l'image est vide.
func trimTransparent(_ image: CGImage, padding: Double = 0.04) -> CGImage? {
  let w = image.width
  let h = image.height
  let bytesPerRow = w * 4
  var buf = [UInt8](repeating: 0, count: h * bytesPerRow)
  let drawn: Bool = buf.withUnsafeMutableBytes { ptr in
    guard let ctx = CGContext(
      data: ptr.baseAddress,
      width: w,
      height: h,
      bitsPerComponent: 8,
      bytesPerRow: bytesPerRow,
      space: CGColorSpaceCreateDeviceRGB(),
      bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue
    ) else { return false }
    ctx.draw(image, in: CGRect(x: 0, y: 0, width: w, height: h))
    return true
  }
  if !drawn { return nil }
  var minX = w, minY = h, maxX = -1, maxY = -1
  for y in 0..<h {
    let row = y * bytesPerRow
    for x in 0..<w where buf[row + x * 4 + 3] > 12 {
      if x < minX { minX = x }
      if x > maxX { maxX = x }
      if y < minY { minY = y }
      if y > maxY { maxY = y }
    }
  }
  if maxX < 0 { return nil }
  let pad = Int(Double(max(maxX - minX, maxY - minY)) * padding)
  let x0 = max(0, minX - pad)
  let y0 = max(0, minY - pad)
  let x1 = min(w - 1, maxX + pad)
  let y1 = min(h - 1, maxY + pad)
  return image.cropping(to: CGRect(x: x0, y: y0, width: x1 - x0 + 1, height: y1 - y0 + 1))
}

/// Réencode une vidéo en H.264 (+ AAC) : plus grand côté limité à maxSize, débit vidéo moyen limité.
func compressVideo(url: URL, maxSize: CGFloat, bitrate: Int, maxBytes: Double) throws -> URL {
  let asset = AVURLAsset(url: url)
  guard let videoTrack = asset.tracks(withMediaType: .video).first else {
    throw SubjectLiftError.unreadable
  }
  let natural = videoTrack.naturalSize
  let longest = max(abs(natural.width), abs(natural.height))
  guard longest > 0 else { throw SubjectLiftError.unreadable }
  let scale = min(1, maxSize / longest)
  let outW = max(2, Int(abs(natural.width) * scale / 2) * 2)
  let outH = max(2, Int(abs(natural.height) * scale / 2) * 2)

  // Débit visé, abaissé pour une longue vidéo afin de rester sous maxBytes
  var rate = bitrate
  let seconds = CMTimeGetSeconds(asset.duration)
  if maxBytes > 0 && seconds > 0 {
    let cap = Int(maxBytes * 8 / seconds) - 96_000
    rate = max(600_000, min(rate, cap))
  }
  // Déjà légère et pas trop grande : on garde l'originale
  if scale >= 1 && videoTrack.estimatedDataRate > 0 && Double(videoTrack.estimatedDataRate) <= Double(rate) * 1.15 {
    return url
  }

  let reader = try AVAssetReader(asset: asset)
  let videoOutput = AVAssetReaderTrackOutput(
    track: videoTrack,
    outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
  )
  videoOutput.alwaysCopiesSampleData = false
  guard reader.canAdd(videoOutput) else { throw SubjectLiftError.unreadable }
  reader.add(videoOutput)

  let outURL = FileManager.default.temporaryDirectory.appendingPathComponent("fifac-video-\(UUID().uuidString).mp4")
  let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
  writer.shouldOptimizeForNetworkUse = true

  let videoSettings: [String: Any] = [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: outW,
    AVVideoHeightKey: outH,
    AVVideoScalingModeKey: AVVideoScalingModeResizeAspectFill,
    AVVideoCompressionPropertiesKey: [
      AVVideoAverageBitRateKey: rate,
      AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
      AVVideoMaxKeyFrameIntervalKey: 60,
    ] as [String: Any],
  ]
  let videoInput = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
  videoInput.expectsMediaDataInRealTime = false
  videoInput.transform = videoTrack.preferredTransform
  guard writer.canAdd(videoInput) else { throw SubjectLiftError.renderFailed }
  writer.add(videoInput)

  var audioOutput: AVAssetReaderTrackOutput?
  var audioInput: AVAssetWriterInput?
  if let audioTrack = asset.tracks(withMediaType: .audio).first {
    var channels = 2
    var sampleRate = 44_100.0
    if let first = audioTrack.formatDescriptions.first {
      let desc = first as! CMAudioFormatDescription
      if let asbd = CMAudioFormatDescriptionGetStreamBasicDescription(desc)?.pointee {
        channels = max(1, min(2, Int(asbd.mChannelsPerFrame)))
        if asbd.mSampleRate == 48_000 { sampleRate = 48_000 }
      }
    }
    let out = AVAssetReaderTrackOutput(track: audioTrack, outputSettings: [AVFormatIDKey: kAudioFormatLinearPCM])
    let inp = AVAssetWriterInput(mediaType: .audio, outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC,
      AVNumberOfChannelsKey: channels,
      AVSampleRateKey: sampleRate,
      AVEncoderBitRateKey: 96_000,
    ])
    inp.expectsMediaDataInRealTime = false
    if reader.canAdd(out) && writer.canAdd(inp) {
      reader.add(out)
      writer.add(inp)
      audioOutput = out
      audioInput = inp
    }
  }

  guard writer.startWriting() else { throw writer.error ?? SubjectLiftError.renderFailed }
  guard reader.startReading() else {
    writer.cancelWriting()
    throw reader.error ?? SubjectLiftError.unreadable
  }
  writer.startSession(atSourceTime: .zero)

  let group = DispatchGroup()
  func pump(_ input: AVAssetWriterInput, _ output: AVAssetReaderTrackOutput, _ queue: DispatchQueue) {
    group.enter()
    input.requestMediaDataWhenReady(on: queue) {
      while input.isReadyForMoreMediaData {
        if reader.status == .reading, let buffer = output.copyNextSampleBuffer() {
          if !input.append(buffer) {
            input.markAsFinished()
            group.leave()
            return
          }
        } else {
          input.markAsFinished()
          group.leave()
          return
        }
      }
    }
  }
  pump(videoInput, videoOutput, DispatchQueue(label: "fifac.compress.video"))
  if let audioInput = audioInput, let audioOutput = audioOutput {
    pump(audioInput, audioOutput, DispatchQueue(label: "fifac.compress.audio"))
  }
  group.wait()

  if reader.status == .failed || writer.status == .failed {
    reader.cancelReading()
    writer.cancelWriting()
    throw writer.error ?? reader.error ?? SubjectLiftError.renderFailed
  }
  let done = DispatchSemaphore(value: 0)
  writer.finishWriting { done.signal() }
  done.wait()
  guard writer.status == .completed else { throw writer.error ?? SubjectLiftError.renderFailed }
  return outURL
}
