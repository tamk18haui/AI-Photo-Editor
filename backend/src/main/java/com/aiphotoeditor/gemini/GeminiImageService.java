// LUMINA_V81_OPENAI
package com.aiphotoeditor.gemini;

import com.aiphotoeditor.common.ApiException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Base64;
import java.util.Set;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

/** Server-only Gemini image provider. The async worker owns jobs and saved result assets. */
@Service
public class GeminiImageService {
    private static final int MAX_SOURCE_BYTES = 20 * 1024 * 1024;
    private static final int MAX_RESULT_BYTES = 25 * 1024 * 1024;
    private static final Set<String> ALLOWED_MODELS = Set.of(
            "gpt-image-2.6-flare", "gpt-image-2.6-sunburst");
    private static final String BASE_URL = "https://api.openai.com/v1/images";

    private final ObjectMapper mapper;
    private final HttpClient http;
    private final String apiKey;
    private final String model;
    private String quality = "low";
    private String complexity = "low";
    @Value("${OPENAI_IMAGE_QUALITY:low}")
    void configureQuality(String value) { quality = value; }
    @Value("${OPENAI_IMAGE_COMPLEXITY:low}")
    void configureComplexity(String value) { complexity = value; }

    @Autowired
    public GeminiImageService(ObjectMapper mapper,
                              @Value("${OPENAI_API_KEY:}") String apiKey,
                              @Value("${OPENAI_IMAGE_MODEL:gpt-image-2.6-flare}") String model) {
        this(mapper, HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(15)).build(), apiKey, model);
    }

    GeminiImageService(ObjectMapper mapper, HttpClient http, String apiKey, String model) {
        this.mapper = mapper;
        this.http = http;
        this.apiKey = apiKey;
        this.model = model;
    }

    public record GeminiEditResponse(String mimeType, String imageBase64, String message) { }

    public GeminiEditResponse edit(String prompt, MultipartFile image) {
        if (image == null || image.isEmpty() || image.getSize() > MAX_SOURCE_BYTES) {
            throw bad("GEMINI_INVALID_IMAGE", "Image must be between 1 byte and 20 MiB");
        }
        final byte[] bytes;
        try {
            bytes = image.getBytes();
        } catch (IOException e) {
            throw bad("GEMINI_INVALID_IMAGE", "Cannot read image");
        }
        String mime = sniff(bytes);
        if (!mime.equals(image.getContentType())) {
            throw bad("GEMINI_INVALID_IMAGE", "Image MIME type does not match file data");
        }
        return generateImage(prompt, bytes, mime, null);
    }

    /** Accepts optional input/mask. Null input is a genuine text-to-image request. */
    public GeminiEditResponse generateImage(String prompt, byte[] source, String mime, byte[] mask) {
        String instruction = prompt == null ? "" : prompt.trim();
        if (instruction.isEmpty() || instruction.length() > 1800) {
            throw bad("GEMINI_INVALID_PROMPT", "Prompt must contain 1-1800 characters");
        }
        if (source != null && (source.length == 0 || source.length > MAX_SOURCE_BYTES || !sniff(source).equals(mime))) {
            throw bad("GEMINI_INVALID_IMAGE", "Unsupported source image");
        }
        if (mask != null && (source == null || mask.length == 0 || mask.length > MAX_SOURCE_BYTES
                || !"image/png".equals(sniff(mask)))) {
            throw bad("GEMINI_INVALID_MASK", "Mask must be a PNG with a source image");
        }
        if (apiKey == null || apiKey.isBlank()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_NOT_CONFIGURED", "Missing server-side OPENAI_API_KEY");
        }
        if (!Set.of("low", "medium", "high").contains(quality) || !Set.of("low", "medium", "high").contains(complexity)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "OPENAI_INVALID_SETTINGS", "Invalid OpenAI quality or complexity");
        }
        if (!ALLOWED_MODELS.contains(model)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_INVALID_MODEL", "Unsupported OpenAI image model");
        }
        try {
            // Only one paid request per user-confirmed job. No automatic retries.
            String outputSize = source == null ? "1024x1024" : "auto";
            byte[] alphaMask = null;
            if (mask != null) {
                // Existing worker composites outside pixels exactly. Reject incompatible
                // sizes before charging instead of resizing/warping a masked edit.
                var original = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(source));
                if (original == null) throw bad("GEMINI_INVALID_IMAGE", "Masked editing requires PNG/JPEG source");
                outputSize = original.getWidth() + "x" + original.getHeight();
                if (!Set.of("1024x1024", "1024x1536", "1536x1024").contains(outputSize))
                    throw bad("OPENAI_MASK_SIZE", "Masked cloud edit requires 1024x1024, 1024x1536 or 1536x1024. Use Local AI for other sizes.");
                alphaMask = toOpenAiMask(mask, original.getWidth(), original.getHeight());
            }
            String promptText = instruction.replace(" The final image input is a mask: white pixels indicate the editable region; preserve outside it.",
                    " Edit only the transparent area in the supplied alpha mask; preserve everything outside it.");
            if (source != null && mask == null) promptText += " Preserve the original subject, identity, composition and aspect ratio unless the user explicitly requests a change.";
            ObjectNode fields = mapper.createObjectNode().put("model", model).put("prompt", promptText)
                    .put("quality", quality).put("complexity", complexity).put("size", outputSize)
                    .put("output_format", "png").put("n", 1);
            HttpRequest.Builder request = HttpRequest.newBuilder().timeout(Duration.ofSeconds(240))
                    .header("Authorization", "Bearer " + apiKey);
            if (source == null) {
                request.uri(URI.create(BASE_URL + "/generations")).header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(fields)));
            } else {
                String boundary = "Lumina-" + java.util.UUID.randomUUID();
                var body = new java.io.ByteArrayOutputStream();
                var iterator = fields.fields();
                while (iterator.hasNext()) {
                    var f = iterator.next();
                    part(body, boundary, f.getKey(), null, null, f.getValue().asText().getBytes(java.nio.charset.StandardCharsets.UTF_8));
                }
                String ext = "image/png".equals(mime) ? "png" : "image/jpeg".equals(mime) ? "jpg" : "webp";
                part(body, boundary, "image", "source." + ext, mime, source);
                if (alphaMask != null) part(body, boundary, "mask", "mask.png", "image/png", alphaMask);
                body.write(("--" + boundary + "--\r\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
                request.uri(URI.create(BASE_URL + "/edits")).header("Content-Type", "multipart/form-data; boundary=" + boundary)
                        .POST(HttpRequest.BodyPublishers.ofByteArray(body.toByteArray()));
            }
            var response = http.send(request.build(), HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            if (status == 429) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "GEMINI_RATE_LIMIT", "OpenAI quota or rate limit reached");
            if (status / 100 != 2) throw new ApiException(HttpStatus.BAD_GATEWAY, "GEMINI_UPSTREAM_ERROR", "OpenAI image request failed (HTTP " + status + ")");
            JsonNode result = mapper.readTree(response.body()).path("data").path(0);
            String imageData = result.path("b64_json").asText("");
            if (imageData.isBlank() || imageData.length() > ((long) MAX_RESULT_BYTES * 4 / 3 + 8))
                throw new ApiException(HttpStatus.BAD_GATEWAY, "GEMINI_NO_IMAGE", "OpenAI did not return a supported image");
            byte[] output;
            try { output = Base64.getDecoder().decode(imageData); }
            catch (IllegalArgumentException ex) { throw new ApiException(HttpStatus.BAD_GATEWAY, "GEMINI_INVALID_RESULT", "Invalid OpenAI image encoding"); }
            if (output.length == 0 || output.length > MAX_RESULT_BYTES || !isValidOutput(output, "image/png"))
                throw new ApiException(HttpStatus.BAD_GATEWAY, "GEMINI_INVALID_RESULT", "Invalid OpenAI PNG result");
            return new GeminiEditResponse("image/png", imageData, result.path("revised_prompt").asText(""));
        } catch (ApiException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "GEMINI_INTERRUPTED", "OpenAI request interrupted");
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "GEMINI_NETWORK_ERROR", "Cannot reach OpenAI API");
        }
    }

    // OpenAI uses transparent pixels to edit, unlike Lumina's white grayscale mask.
    static byte[] toOpenAiMask(byte[] mask, int w, int h) throws IOException {
        var original = javax.imageio.ImageIO.read(new java.io.ByteArrayInputStream(mask));
        if (original == null || original.getWidth() != w || original.getHeight() != h
                || original.getColorModel().getColorSpace().getType() != java.awt.color.ColorSpace.TYPE_GRAY
                || original.getSampleModel().getSampleSize(0) != 8)
            throw bad("GEMINI_INVALID_MASK", "Mask must be 8-bit grayscale PNG matching the source");
        var alpha = new java.awt.image.BufferedImage(w, h, java.awt.image.BufferedImage.TYPE_INT_ARGB);
        boolean selected = false;
        for (int y=0; y<h; y++) for (int x=0; x<w; x++) {
            int v = original.getRaster().getSample(x,y,0);
            if (v > 0) selected = true;
            alpha.setRGB(x,y, ((255-v)<<24) | 0x00ffffff);
        }
        if (!selected) throw bad("GEMINI_INVALID_MASK", "Mask is empty");
        var out = new java.io.ByteArrayOutputStream();
        javax.imageio.ImageIO.write(alpha,"png",out);
        if (out.size() >= 4*1024*1024) throw bad("GEMINI_INVALID_MASK", "OpenAI mask exceeds 4 MiB");
        return out.toByteArray();
    }

    private static void part(java.io.ByteArrayOutputStream out, String boundary, String name,
                             String filename, String mime, byte[] data) throws IOException {
        String header = "--" + boundary + "\r\nContent-Disposition: form-data; name=\"" + name + "\"";
        if (filename != null) header += "; filename=\"" + filename + "\"\r\nContent-Type: " + mime;
        out.write((header + "\r\n\r\n").getBytes(java.nio.charset.StandardCharsets.UTF_8));
        out.write(data);
        out.write("\r\n".getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private static boolean isValidOutput(byte[] bytes, String mime) {
        try { return sniff(bytes).equals(mime); }
        catch (ApiException ignored) { return false; }
    }

    /** Reject mismatched/untrusted image signatures before reaching Gemini. */
    static String sniff(byte[] data) {
        if (data == null || data.length < 12) throw bad("GEMINI_INVALID_IMAGE", "Unsupported image data");
        if ((data[0] & 255) == 137 && data[1] == 80 && data[2] == 78 && data[3] == 71
                && data[4] == 13 && data[5] == 10 && data[6] == 26 && data[7] == 10) return "image/png";
        if ((data[0] & 255) == 255 && (data[1] & 255) == 216 && (data[2] & 255) == 255) return "image/jpeg";
        if (data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F'
                && data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P') return "image/webp";
        throw bad("GEMINI_INVALID_IMAGE", "Only PNG, JPEG and WebP files are supported");
    }

    private static ApiException bad(String code, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message);
    }
}

