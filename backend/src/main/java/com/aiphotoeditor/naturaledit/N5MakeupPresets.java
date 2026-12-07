package com.aiphotoeditor.naturaledit;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import java.util.List;
import java.util.Map;

/** Same effects, intensities and colors as MakeupLivePanel; applied in one N4 request. */
final class N5MakeupPresets {
    record Effect(String name, double intensity, String color) {}
    private static Effect e(String n,double i) {return new Effect(n,i,null);}
    private static Effect e(String n,double i,String c) {return new Effect(n,i,c);}
    private static final Map<String,List<Effect>> RECIPES=Map.ofEntries(
        Map.entry("NATURAL",List.of(e("LIPSTICK",.32,"#b67a78"),e("BLUSH",.2,"#d69a91"),e("SKIN_SMOOTH",.25),e("FACE_RELIGHT",.15))),
        Map.entry("DAILY",List.of(e("LIPSTICK",.48,"#b6586d"),e("BLUSH",.33,"#d48a84"),e("FOUNDATION",.2),e("EYEBROW_COLOR",.18),e("SKIN_SMOOTH",.25))),
        Map.entry("SOFT_GLAM",List.of(e("LIPSTICK",.62,"#a3526d"),e("EYESHADOW",.4),e("EYELINER",.35),e("BLUSH",.33),e("LIP_GLOSS",.24),e("HIGHLIGHT",.2))),
        Map.entry("PARTY",List.of(e("LIPSTICK",.8,"#922f51"),e("EYESHADOW",.55,"#79566d"),e("EYELINER",.55),e("EYEBROW_COLOR",.3),e("CONTOUR",.3),e("HIGHLIGHT",.3))),
        Map.entry("NUDE",List.of(e("LIP_MATTE",.45,"#bc8a7b"),e("FOUNDATION",.2),e("BLUSH",.18,"#c58066"))),
        Map.entry("PEACH",List.of(e("LIPSTICK",.5,"#cb755f"),e("BLUSH",.35,"#d48a84"),e("LIP_GLOSS",.18),e("HIGHLIGHT",.18))),
        Map.entry("FRESH",List.of(e("LIP_GLOSS",.35,"#c85175"),e("FACE_RELIGHT",.25),e("UNDER_EYE_BRIGHTEN",.35),e("BLUSH",.25))),
        Map.entry("CLASSIC",List.of(e("LIP_MATTE",.7,"#b34652"),e("EYELINER",.5),e("EYEBROW_COLOR",.25),e("FOUNDATION",.2))),
        Map.entry("WARM_BROWN",List.of(e("LIPSTICK",.5,"#985244"),e("EYESHADOW",.4,"#8a6c59"),e("CONTOUR",.25),e("BLUSH",.22,"#c58066"))),
        Map.entry("COOL",List.of(e("LIPSTICK",.55,"#925e70"),e("EYESHADOW",.4,"#696b91"),e("BLUSH",.24,"#b37587"))),
        Map.entry("BRIGHT",List.of(e("UNDER_EYE_BRIGHTEN",.45),e("FACE_RELIGHT",.3),e("HIGHLIGHT",.25),e("TEETH_WHITEN",.25))),
        Map.entry("SHARP",List.of(e("EYELINER",.4),e("EYEBROW_COLOR",.35),e("CONTOUR",.32),e("LIP_MATTE",.35)))
    );
    static boolean supports(String name){return RECIPES.containsKey(name);}
    static ArrayNode effects(ObjectMapper mapper,String name){
        ArrayNode array=mapper.createArrayNode();
        for(Effect item:RECIPES.get(name)){
            var effect=array.addObject().put("effect",item.name()).put("intensity",item.intensity()).put("feather",.25);
            if(item.color()!=null)effect.put("color",item.color());
        }
        return array;
    }
    static String fromPrompt(String text){
        if(text.contains("soft glam"))return "SOFT_GLAM";
        if(text.contains("da tiec"))return "PARTY";
        if(text.contains("hang ngay"))return "DAILY";
        if(text.contains("hong dao"))return "PEACH";
        if(text.contains("trong treo"))return "FRESH";
        if(text.contains("co dien"))return "CLASSIC";
        if(text.contains("nau am"))return "WARM_BROWN";
        if(text.contains("mau lanh"))return "COOL";
        if(text.contains("tuoi sang"))return "BRIGHT";
        if(text.contains("sac net"))return "SHARP";
        if(text.contains("nude"))return "NUDE";
        if(text.contains("tu nhien")||text.contains("nhe nhang"))return "NATURAL";
        return null;
    }
    private N5MakeupPresets(){}
}
