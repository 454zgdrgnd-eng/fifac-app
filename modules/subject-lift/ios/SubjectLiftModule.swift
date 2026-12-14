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
