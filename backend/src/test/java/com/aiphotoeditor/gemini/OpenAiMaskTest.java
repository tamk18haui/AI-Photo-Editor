package com.aiphotoeditor.gemini;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
class OpenAiMaskTest {
    @Test void whiteBecomesTransparentAndBlackStaysOpaque() throws Exception {
        var img = new BufferedImage(3, 1, BufferedImage.TYPE_BYTE_GRAY);
        img.getRaster().setSample(0,0,0,0);
        img.getRaster().setSample(1,0,0,255);
        img.getRaster().setSample(2,0,0,128);
        var out = new ByteArrayOutputStream(); ImageIO.write(img,"png",out);
        var decoded = ImageIO.read(new ByteArrayInputStream(GeminiImageService.toOpenAiMask(out.toByteArray(),3,1)));
        assertEquals(255, decoded.getRGB(0,0) >>> 24);
        assertEquals(0, decoded.getRGB(1,0) >>> 24);
        assertEquals(127, decoded.getRGB(2,0) >>> 24);
    }
}
