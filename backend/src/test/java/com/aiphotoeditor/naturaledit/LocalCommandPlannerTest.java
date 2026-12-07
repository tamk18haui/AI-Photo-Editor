package com.aiphotoeditor.naturaledit;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LocalCommandPlannerTest {
    private final LocalCommandPlanner planner = new LocalCommandPlanner(new ObjectMapper());
    private final EditPlanValidator validator = new EditPlanValidator();

    @Test void upscaleOnlySupportsTwoTimes() {
        var step = validator.validate(planner.plan("Làm nét x2")).get(0);
        assertEquals("UPSCALE", step.tool());
        assertEquals(2, step.arguments().path("scale").asInt());
        assertThrows(com.aiphotoeditor.common.ApiException.class, () -> planner.plan("Làm nét x4"));
        assertThrows(com.aiphotoeditor.common.ApiException.class, () -> planner.plan("Upscale 4x"));
        var plan = planner.plan("Làm nét x2");
        var args = (com.fasterxml.jackson.databind.node.ObjectNode) plan.path("steps").get(0).path("arguments");
        args.put("scale", 4);
        assertThrows(com.aiphotoeditor.common.ApiException.class, () -> validator.validate(plan));
        args.put("scale", 2.9);
        assertThrows(com.aiphotoeditor.common.ApiException.class, () -> validator.validate(plan));
        args.put("scale", 2);
        assertEquals(1, validator.validate(plan).size());
    }

    @Test void executesMultipleExistingToolsWithoutImageApi() {
        var result = planner.plan("Xoay phải 90 độ, tăng sáng 20% rồi làm nét x2");
        assertNotNull(result);
        var steps = validator.validate(result);
        assertEquals(3, steps.size());
        assertEquals("ROTATE", steps.get(0).tool());
        assertEquals(90, steps.get(0).arguments().path("angle").asDouble());
        assertEquals("ADJUST", steps.get(1).tool());
        assertEquals(120, steps.get(1).arguments().path("brightness").asDouble());
        assertEquals("UPSCALE", steps.get(2).tool());
        assertTrue(steps.stream().noneMatch(step -> "GEMINI_IMAGE".equals(step.executor())));
    }

    @Test void handlesLocalRemoveBackground() {
        assertEquals("REMOVE_BACKGROUND",
                validator.validate(planner.plan("Xóa nền ảnh này")).get(0).tool());
    }

    @Test void handlesExistingAdvancedAdjustments() {
        var result = planner.plan("Làm mờ 4, lật ngang và tăng độ chói 15");
        var steps = validator.validate(result);
        assertEquals("ADJUST", steps.get(0).tool());
        assertEquals(4, steps.get(0).arguments().path("blur").asDouble());
        assertEquals("FLIP", steps.get(1).tool());
        assertEquals(115, steps.get(2).arguments().path("highlights").asDouble());
    }

    @Test void neverGuessesGenerativeImageOrInvalidNumbers() {
        assertNull(planner.plan("Thay áo thành vest đen"));
        assertNull(planner.plan("Tăng sáng 900%"));
        assertNull(planner.plan("Xóa người ở góc trái"));
    }

    @Test void keepsAccentAndCaseInEditableTextAndUsesBuiltInFilter() {
        var plan = planner.plan("Thêm chữ \"Chúc mừng sinh nhật\" màu trắng rồi chuyển sang đen trắng");
        var steps = validator.validate(plan);
        assertEquals(2,steps.size());
        assertEquals("ADD_TEXT",steps.get(0).tool());
        assertEquals("Chúc mừng sinh nhật",steps.get(0).arguments().path("text").asText());
        assertEquals("#ffffff",steps.get(0).arguments().path("color").asText());
        assertEquals("SET_FILTER",steps.get(1).tool());
        assertEquals("bw",steps.get(1).arguments().path("preset").asText());
    }

    @Test void quotedTextKeepsCommasAndConjunctions() {
        var plan = planner.plan("Thêm chữ \"Tình yêu, gia đình và bạn bè\" rồi xoay 90 độ");
        var steps = validator.validate(plan);
        assertEquals(2, steps.size());
        assertEquals("Tình yêu, gia đình và bạn bè", steps.get(0).arguments().path("text").asText());
        assertEquals("ROTATE", steps.get(1).tool());
    }

    @Test void quotedCaptionCannotTriggerUnrelatedAiTool() {
        var steps = validator.validate(planner.plan("Thêm chữ \"Xóa nền, làm nét\" màu trắng"));
        assertEquals(1, steps.size());
        assertEquals("FRONTEND", steps.get(0).executor());
        assertEquals("ADD_TEXT", steps.get(0).tool());
        assertEquals("Xóa nền, làm nét", steps.get(0).arguments().path("text").asText());
    }

    @Test void removingCanvasBackgroundIsNotConfusedWithAiBackgroundRemoval() {
        var plan = planner.plan("Bỏ màu nền");
        var steps = validator.validate(plan);
        assertEquals("FRONTEND", steps.get(0).executor());
        assertEquals("SET_BACKGROUND", steps.get(0).tool());
        assertEquals("transparent", steps.get(0).arguments().path("backgroundType").asText());
    }

    @Test void choosesExistingBackgroundAndLocalEnhancementTools() {
        var plan = planner.plan("Đổi nền thành màu đỏ rồi khử nhiễu");
        var steps = validator.validate(plan);
        assertEquals("SET_BACKGROUND", steps.get(0).tool());
        assertEquals("#ef4444", steps.get(0).arguments().path("color").asText());
        assertEquals("DENOISE", steps.get(1).tool());
    }

    @Test void choosesN4MakeupForLipstickWithoutPaidImageGeneration() {
        var plan=planner.plan("Tô son đỏ rồi phục hồi khuôn mặt");
        var steps=validator.validate(plan);
        assertEquals("MAKEUP",steps.get(0).tool());
        assertEquals("LIPSTICK",steps.get(0).arguments().path("effect").asText());
        assertEquals("#ef4444",steps.get(0).arguments().path("color").asText());
        assertEquals("FACE_RESTORE",steps.get(1).tool());
        assertTrue(steps.stream().noneMatch(step->"GEMINI_IMAGE".equals(step.executor())));
    }
    @Test void negationNeverRunsTheNegatedTool() {
        assertNull(planner.plan("Đừng xóa nền, chỉ làm nét thôi"));
        assertNull(planner.plan("Không xóa nền"));
    }
    @Test void relativeBrightnessAndPositionAreExplicit() {
        var steps = validator.validate(planner.plan("Tăng sáng thêm 10% rồi thêm chữ \"Lumina\" ở góc dưới phải"));
        assertEquals(1, steps.get(0).arguments().path("relative").asInt());
        assertEquals(110, steps.get(0).arguments().path("brightness").asDouble());
        assertEquals(.85, steps.get(1).arguments().path("y").asDouble());
        assertEquals(.58, steps.get(1).arguments().path("x").asDouble());
    }
    @Test void usesNewMakeupEffectNames() {
        String[] prompts={"Son lì", "Giảm thâm mắt", "Tạo khối", "Bắt sáng"};
        String[] effects={"LIP_MATTE","UNDER_EYE_BRIGHTEN","CONTOUR","HIGHLIGHT"};
        for(int i=0;i<prompts.length;i++) assertEquals(effects[i],
            validator.validate(planner.plan(prompts[i])).get(0).arguments().path("effect").asText());
    }
    @Test void naturalMakeupUsesOneN4Preset() {
        var step=validator.validate(planner.plan("Trang điểm tự nhiên cho khuôn mặt 2")).get(0);
        assertEquals("NATURAL",step.arguments().path("preset").asText());
        assertEquals(1,step.arguments().path("faceIndex").asInt());
        assertEquals(4,N5MakeupPresets.effects(new ObjectMapper(),"NATURAL").size());
    }
    @Test void ambiguousFaceLocationMustNotDefaultToFirstFace() {
        assertNull(planner.plan("Tô son cho người bên trái"));
    }
}
// LUMINA_V53_X2_ONLY
