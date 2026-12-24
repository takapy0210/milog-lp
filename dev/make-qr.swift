// App Store の milog のページの QR コード(assets/app-store-qr.svg)を作る。外部のサービスやライブラリは使わず、macOS の CoreImage で作る。
// 使い方: swift dev/make-qr.swift https://apps.apple.com/jp/app/id6843539352 > assets/app-store-qr.svg
// URL を変えたら作り直す(tests/site.test.mjs が site.js の appStoreQrUrl と SVG の data-url の食い違いを落とす)。
import CoreImage
import Foundation

let args = CommandLine.arguments
guard args.count == 2, let data = args[1].data(using: .ascii) else {
  FileHandle.standardError.write("usage: swift dev/make-qr.swift <url>\n".data(using: .utf8)!)
  exit(1)
}
let filter = CIFilter(name: "CIQRCodeGenerator")!
filter.setValue(data, forKey: "inputMessage")
filter.setValue("M", forKey: "inputCorrectionLevel")
let image = filter.outputImage!
let w = Int(image.extent.width), h = Int(image.extent.height)
let ctx = CIContext()
var px = [UInt8](repeating: 0, count: w * h * 4)
ctx.render(image, toBitmap: &px, rowBytes: w * 4, bounds: image.extent, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
// CoreImage の画像は下から上なので、行を上下逆にたどる。出力にはもともと 1 マスの余白が付いている
var d = ""
for y in 0..<h {
  let row = h - 1 - y
  var x = 0
  while x < w {
    if px[(row * w + x) * 4] < 128 {
      var run = 1
      while x + run < w && px[(row * w + x + run) * 4] < 128 { run += 1 }
      d += "M\(x) \(y)h\(run)v1h-\(run)z"
      x += run
    } else { x += 1 }
  }
}
print("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"-3 -3 \(w + 6) \(h + 6)\" shape-rendering=\"crispEdges\" data-url=\"\(args[1])\"><rect x=\"-3\" y=\"-3\" width=\"\(w + 6)\" height=\"\(h + 6)\" fill=\"#fff\"/><path fill=\"#1a1a1a\" d=\"\(d)\"/></svg>")
