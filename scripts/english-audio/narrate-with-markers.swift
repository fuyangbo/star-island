import Foundation
import AVFoundation

final class CompletionDelegate: NSObject, AVSpeechSynthesizerDelegate {
    var completed: (() -> Void)?
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) { completed?() }
}

// Generate PCM speech and the synthesizer's real word offsets together.
let arguments = CommandLine.arguments
guard arguments.count == 4 else { fatalError("Usage: narrate text.txt audio.caf markers.json") }
let text = try String(contentsOfFile: arguments[1], encoding: .utf8)
let synth = AVSpeechSynthesizer()
let utterance = AVSpeechUtterance(string: text)
utterance.voice = AVSpeechSynthesisVoice.speechVoices().first { $0.name == "Samantha" && $0.language == "en-US" } ?? AVSpeechSynthesisVoice(language: "en-US")
utterance.rate = 0.43
let lock = NSLock()
var file: AVAudioFile?
var finished = false
var failure: String?
var sampleRate: Double = 0
var bytesPerFrame: Double = 0
var frames: Int64 = 0
var segmentStartFrame: Int64 = 0
var markers: [[String: Any]] = []
let delegate = CompletionDelegate()
delegate.completed = { lock.lock(); finished = true; lock.unlock() }
synth.delegate = delegate
synth.write(utterance, toBufferCallback: { buffer in
    lock.lock(); defer { lock.unlock() }
    guard let pcm = buffer as? AVAudioPCMBuffer else { return }
    if pcm.frameLength == 0 { segmentStartFrame = frames; return }
    do {
        if file == nil {
            file = try AVAudioFile(forWriting: URL(fileURLWithPath: arguments[2]), settings: pcm.format.settings)
            sampleRate = pcm.format.sampleRate
            bytesPerFrame = Double(pcm.format.streamDescription.pointee.mBytesPerFrame)
        }
        try file?.write(from: pcm)
        frames += Int64(pcm.frameLength)
    } catch { failure = error.localizedDescription; finished = true }
}, toMarkerCallback: { incoming in
    lock.lock(); defer { lock.unlock() }
    for marker in incoming where marker.mark == .word {
        markers.append(["offset": marker.byteSampleOffset, "segmentStartFrame": segmentStartFrame, "location": marker.textRange.location, "length": marker.textRange.length])
    }
})
let deadline = Date().addingTimeInterval(90)
while Date() < deadline {
    RunLoop.current.run(until: Date().addingTimeInterval(0.02))
    lock.lock(); let done = finished; lock.unlock()
    if done { break }
}
lock.lock()
file = nil
let result: [String: Any] = ["sampleRate": sampleRate, "bytesPerFrame": bytesPerFrame, "frames": frames, "markers": markers]
let problem = failure
let done = finished
lock.unlock()
guard done, problem == nil, !markers.isEmpty else { fatalError(problem ?? "Speech synthesis did not produce word markers") }
try JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted, .sortedKeys]).write(to: URL(fileURLWithPath: arguments[3]))
print("Generated \(markers.count) word markers, \(frames) audio frames at \(sampleRate) Hz")
