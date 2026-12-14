import CoreImage
import ExpoModulesCore
import UIKit
import Vision

/// Erreurs renvoyées à JavaScript (le JS garde alors la photo d'origine).
enum SubjectLiftError: Error {
  case unsupported
  case unreadable
  case noSubject
  case renderFailed
}

/// Détoure le sujet d'une photo (comme « Copier le sujet » dans Photos) et renvoie un PNG à fond transparent.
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
      guard let cgImage = context.createCGImage(masked, from: masked.extent),
            let data = UIImage(cgImage: cgImage).pngData() else {
        throw SubjectLiftError.renderFailed
      }

      let output = FileManager.default.temporaryDirectory
        .appendingPathComponent("fifac-lift-\(UUID().uuidString).png")
      try data.write(to: output)
      return output.absoluteString
    }
  }
}
