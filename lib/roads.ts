// Fixed road network for the Yeoncheon demo. Distances, durations and shapes
// were returned together for each ordered pair by the OSRM car profile.
// © OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright
export type Stop="A"|"B"|"C"|"H";
export type Segment={meters:number;seconds:number;line:string};
export const NETWORK="yeoncheon-osrm-v1";
const table:Record<string,Segment>={
  AB: { meters:4765,seconds:740.9,line:"gmwgFcx}fW[e@iAqBw@uA_@k@MSKMMIMIOIiAe@_Ag@e@[cAu@u@k@i@a@g@g@iFiFcBeBwA_BSQSMu@e@a@SYQMIKMKSM[ISKUm@aA}CmEmAaB_@c@y@_Aw@_AQW[e@w@aAy@_Aw@_AU[IOKUKUGWIc@YyA_@cBMk@I[ISI[M[m@eAQ]Sa@KYIUEUUy@Ka@MYCCIMOMQQUMSM_@KWCM?SBUDULKJQRWb@s@vAUd@GZALARAH?LFjABh@A\\?XCTCTETOb@KVORQVQNOJID]JSDaIlAUFOFSH_@N[J]FQDS@YBCg@CUEQMYO[qB_ESg@Y}CGM}B}@]YW_@CKOq@g@wC]kAKOc@m@}AeBa@aAa@_Aa@k@y@mBaAoBUWKKKi@_AeEO_AuCmA}@KmAEyCwA_C{AcC_Ae@Ym@m@WyAgA_D]NOLUF[Ba@Am@Co@Io@?w@ASLMVUDOEOMK[OE}@Qk@U[Wa@Iq@Eq@Mo@S{@c@]OMI" },
  AC: { meters:2194,seconds:168.5,line:"gmwgFcx}fW[e@iAqBw@uA_@k@MSKMMIMIOIiAe@_Ag@e@[cAu@u@k@i@a@g@g@iFiFcBeBwA_BSQSMu@e@a@SYQMIKMcBvAwA~AoExCsAd@m@HaAIw@DmDt@kBXeBP}HRmDLcA@sA]o@E}BJcCJ{@PmBz@yAp@OH" },
  AH: { meters:13612,seconds:1042.6,line:"gmwgFcx}fW[e@iAqBw@uA_@k@MSKMMIMIOIiAe@_Ag@e@[cAu@u@k@i@a@g@g@iFiFcBeBwA_BSQSMu@e@a@SYQMIKMcBvAwA~AoExCsAd@m@HaAIw@DmDt@kBXeBP}HRmDLcA@sA]o@E}BJcCJ{@PmBz@yAp@_CvAo@Vi@Lw@F_AJ{@XcAr@iBnB}DzEi@l@eAr@g@Pa@JuDx@m@VSXGHu@rFO`ADZPFXEjAYZ@RZGr@WZk@NkBFUHSZ?@Ab@Db@PP`@BTJJT?l@Mj@]j@a@\\Yv@On@WV{@Hq@@UJKVBVRTb@Xh@Bd@S|@[ZGV@VXJp@?f@k@`AYr@C^@NPl@P\\JZJv@Oh@e@XO`@AR@^J\\`@ZZb@PXHv@`@zH@bAMlAe@vAa@|ASvB?z@AhAa@bA_Aj@mAz@_BrC{@fBEz@LbG?rASdBe@zBQr@c@fBAlAFj@X|@bAhCJl@F`AItABt@PpA~@rGRvBD|BYdD]rAYj@e@f@}@d@_A`@e@b@~FhBjFbAnA`@j@v@d@`AbCxFl@xAt@bBb@z@HJLRNNPNb@`@|D`ChKxEvB`AzGzAhIzAbFdAb@VJFfGvEBBt@h@f@`@l@RnFrAXJLFHFVPVVjBhCRVfBdClClEpJnNrJrNzFpIBB^h@DFJJnJxNXb@`@r@`C~C~CvCjCrBfD`C~AdAfEpCdBjA|BzAxA`AhAl@nB|@hCv@x@RVF|Hd@b@ElEe@fDs@\\G^Ej@Er@GtBKbBCdA@dADf@B|@LvCb@RDd@LjA\\JDdA\\~CjANFlC`APFVDVF|@J`DTdET~@D~@AbD]dBQbBIbBGh@Cv@GZCh@EvLu@bPaA`@CnEOD@nFh@jDb@HyA" },
  BA: { meters:4765,seconds:741,line:"{j}gFymbgWLH\\Nz@b@n@Rp@Lp@D`@HZVj@T|@PNDJZNLNDTELWRMv@@n@?n@Hl@B`@@ZCTGNM\\OfA~CVxAl@l@d@XbC~@~BzAxCvAlAD|@JtClAN~@~@dEJh@JJTV`AnBx@lB`@j@`@~@`@`A|AdBb@l@JN\\jAf@vCNp@BJV^\\X|B|@FLX|CRf@pB~DNZLXDPBTBf@XCRAPE\\GZK^ORINGTG`ImARE\\KHENKPOPWNSJWNc@DUBUBU?Y@]Ci@GkA?M@I@S@MF[Te@r@wAVc@PSJKTMTERCL?VB^JRLTLPPNLHLBBLXJ`@Tx@DTHTJXR`@P\\l@dALZHZHRHZLj@^bBXxAHb@FVJTJTHNTZv@~@x@~@v@`AZd@PVv@~@x@~@^b@lA`B|ClEl@`AJTHRLZJRJLLHXP`@Rt@d@RLRPvA~AbBdBhFhFf@f@h@`@t@j@bAt@d@Z~@f@hAd@NHLHLHJLLR^j@v@tAhApBZd@" },
  BC: { meters:5214,seconds:751.2,line:"{j}gFymbgWLH\\Nz@b@n@Rp@Lp@D`@HZVj@T|@PNDJZNLNDTELWRMv@@n@?n@Hl@B`@@ZCTGNM\\OfA~CVxAl@l@d@XbC~@~BzAxCvAlAD|@JtClAN~@~@dEJh@JJTV`AnBx@lB`@j@`@~@`@`A|AdBb@l@JN\\jAf@vCNp@BJV^\\X|B|@FLX|CRf@pB~DNZLXDPBTBf@XCRAPE\\GZK^ORINGTG`ImARE\\KHENKPOPWNSJWNc@DUBUBU?Y@]Ci@GkA?M@I@S@MF[Te@r@wAVc@PSJKTMTERCL?VB^JRLTLPPNLHLBBLXJ`@Tx@DTHTJXR`@P\\l@dALZHZHRHZLj@^bBXxAHb@FVJTJTHNTZv@~@x@~@v@`AZd@PVv@~@x@~@^b@lA`B|ClEl@`AJTHRLZJRcBvAwA~AoExCsAd@m@HaAIw@DmDt@kBXeBP}HRmDLcA@sA]o@E}BJcCJ{@PmBz@yAp@OH" },
  BH: { meters:16632,seconds:1625.3,line:"{j}gFymbgWLH\\Nz@b@n@Rp@Lp@D`@HZVj@T|@PNDJZNLNDTELWRMv@@n@?n@Hl@B`@@ZCTGNM\\OfA~CVxAl@l@d@XbC~@~BzAxCvAlAD|@JtClAN~@~@dEJh@JJTV`AnBx@lB`@j@`@~@`@`A|AdBb@l@JN\\jAf@vCNp@BJV^\\X|B|@FLX|CRf@pB~DNZLXDPBTBf@XCRAPE\\GZK^ORINGTG`ImARE\\KHENKPOPWNSJWNc@DUBUBU?Y@]Ci@GkA?M@I@S@MF[Te@r@wAVc@PSJKTMTERCL?VB^JRLTLPPNLHLBBLXJ`@Tx@DTHTJXR`@P\\l@dALZHZHRHZLj@^bBXxAHb@FVJTJTHNTZv@~@x@~@v@`AZd@PVv@~@x@~@^b@lA`B|ClEl@`AJTHRLZJRcBvAwA~AoExCsAd@m@HaAIw@DmDt@kBXeBP}HRmDLcA@sA]o@E}BJcCJ{@PmBz@yAp@_CvAo@Vi@Lw@F_AJ{@XcAr@iBnB}DzEi@l@eAr@g@Pa@JuDx@m@VSXGHu@rFO`ADZPFXEjAYZ@RZGr@WZk@NkBFUHSZ?@Ab@Db@PP`@BTJJT?l@Mj@]j@a@\\Yv@On@WV{@Hq@@UJKVBVRTb@Xh@Bd@S|@[ZGV@VXJp@?f@k@`AYr@C^@NPl@P\\JZJv@Oh@e@XO`@AR@^J\\`@ZZb@PXHv@`@zH@bAMlAe@vAa@|ASvB?z@AhAa@bA_Aj@mAz@_BrC{@fBEz@LbG?rASdBe@zBQr@c@fBAlAFj@X|@bAhCJl@F`AItABt@PpA~@rGRvBD|BYdD]rAYj@e@f@}@d@_A`@e@b@~FhBjFbAnA`@j@v@d@`AbCxFl@xAt@bBb@z@HJLRNNPNb@`@|D`ChKxEvB`AzGzAhIzAbFdAb@VJFfGvEBBt@h@f@`@l@RnFrAXJLFHFVPVVjBhCRVfBdClClEpJnNrJrNzFpIBB^h@DFJJnJxNXb@`@r@`C~C~CvCjCrBfD`C~AdAfEpCdBjA|BzAxA`AhAl@nB|@hCv@x@RVF|Hd@b@ElEe@fDs@\\G^Ej@Er@GtBKbBCdA@dADf@B|@LvCb@RDd@LjA\\JDdA\\~CjANFlC`APFVDVF|@J`DTdET~@D~@AbD]dBQbBIbBGh@Cv@GZCh@EvLu@bPaA`@CnEOD@nFh@jDb@HyA" },
  CA: { meters:2194,seconds:165.9,line:"szzgFei~fWNIxAq@lB{@z@QbCK|BKn@DrA\\bAAlDM|HSdBQjBYlDu@v@E`AHl@IrAe@nEyCvA_BbBwAJLLHXP`@Rt@d@RLRPvA~AbBdBhFhFf@f@h@`@t@j@bAt@d@Z~@f@hAd@NHLHLHJLLR^j@v@tAhApBZd@" },
  CB: { meters:5214,seconds:754.3,line:"szzgFei~fWNIxAq@lB{@z@QbCK|BKn@DrA\\bAAlDM|HSdBQjBYlDu@v@E`AHl@IrAe@nEyCvA_BbBwAKSM[ISKUm@aA}CmEmAaB_@c@y@_Aw@_AQW[e@w@aAy@_Aw@_AU[IOKUKUGWIc@YyA_@cBMk@I[ISI[M[m@eAQ]Sa@KYIUEUUy@Ka@MYCCIMOMQQUMSM_@KWCM?SBUDULKJQRWb@s@vAUd@GZALARAH?LFjABh@A\\?XCTCTETOb@KVORQVQNOJID]JSDaIlAUFOFSH_@N[J]FQDS@YBCg@CUEQMYO[qB_ESg@Y}CGM}B}@]YW_@CKOq@g@wC]kAKOc@m@}AeBa@aAa@_Aa@k@y@mBaAoBUWKKKi@_AeEO_AuCmA}@KmAEyCwA_C{AcC_Ae@Ym@m@WyAgA_D]NOLUF[Ba@Am@Co@Io@?w@ASLMVUDOEOMK[OE}@Qk@U[Wa@Iq@Eq@Mo@S{@c@]OMI" },
  CH: { meters:11418,seconds:874.1,line:"szzgFei~fWoBlAo@Vi@Lw@F_AJ{@XcAr@iBnB}DzEi@l@eAr@g@Pa@JuDx@m@VSXGHu@rFO`ADZPFXEjAYZ@RZGr@WZk@NkBFUHSZ?@Ab@Db@PP`@BTJJT?l@Mj@]j@a@\\Yv@On@WV{@Hq@@UJKVBVRTb@Xh@Bd@S|@[ZGV@VXJp@?f@k@`AYr@C^@NPl@P\\JZJv@Oh@e@XO`@AR@^J\\`@ZZb@PXHv@`@zH@bAMlAe@vAa@|ASvB?z@AhAa@bA_Aj@mAz@_BrC{@fBEz@LbG?rASdBe@zBQr@c@fBAlAFj@X|@bAhCJl@F`AItABt@PpA~@rGRvBD|BYdD]rAYj@e@f@}@d@_A`@e@b@~FhBjFbAnA`@j@v@d@`AbCxFl@xAt@bBb@z@HJLRNNPNb@`@|D`ChKxEvB`AzGzAhIzAbFdAb@VJFfGvEBBt@h@f@`@l@RnFrAXJLFHFVPVVjBhCRVfBdClClEpJnNrJrNzFpIBB^h@DFJJnJxNXb@`@r@`C~C~CvCjCrBfD`C~AdAfEpCdBjA|BzAxA`AhAl@nB|@hCv@x@RVF|Hd@b@ElEe@fDs@\\G^Ej@Er@GtBKbBCdA@dADf@B|@LvCb@RDd@LjA\\JDdA\\~CjANFlC`APFVDVF|@J`DTdET~@D~@AbD]dBQbBIbBGh@Cv@GZCh@EvLu@bPaA`@CnEOD@nFh@jDb@HyA" },
  HA: { meters:13632,seconds:1040.2,line:"gbqgF}nrfWIxAkDc@oFi@EAoENa@BcP`AwLt@i@D[Bc@CMEKEIIIKEGGSSLYPw@^cB^eBPcD\\_A@_AEeEUaDU}@KWGWEQGmCaAOG_DkAeA]KEkA]e@MSEwCc@}@Mg@CeAEeAAcBBuBJs@Fk@D_@D]FgDr@mEd@c@D}He@WGy@SiCw@oB}@iAm@yAaA}B{AeBkAgEqC_BeAgDaCkCsB_DwCaC_Da@s@Yc@oJyNKKEG_@i@CC{FqIsJsNqJoNmCmEgBeCSWkBiCWWWQIGMGYKoFsAm@Sg@a@u@i@CCgGwEKGc@WcFeAiI{A{G{AwBaAiKyE}DaCc@a@QOOOMSIKc@{@u@cBm@yAcCyFe@aAk@w@oAa@kFcA_GiBd@c@~@a@|@e@d@g@Xk@\\sAXeDE}BSwB_AsGQqACu@HuAGaAKm@cAiCY}@Gk@@mAb@gBPs@d@{BReB?sAMcGD{@z@gB~AsClA{@~@k@`@cA@iA?{@RwB`@}Ad@wALmAAcAa@{HIw@QY[c@a@[K]A_@@SNa@d@YNi@Kw@K[Q]Qm@AOB_@Xs@j@aA?g@Kq@WYWA[F}@Ze@Ri@Cc@YSUCWJWTKp@Az@IVWNo@Xw@`@]\\k@Lk@?m@KUUKa@CQQEc@@c@?AR[TIjBGj@OV[Fs@S[[AkAXYDQGE[NaAt@sFFIRYl@WtDy@`@Kf@QdAs@h@m@|D{EhBoBbAs@z@Y~@Kv@Gh@Mn@W~BwAxAq@lB{@z@QbCK|BKn@DrA\\bAAlDM|HSdBQjBYlDu@v@E`AHl@IrAe@nEyCvA_BbBwAJLLHXP`@Rt@d@RLRPvA~AbBdBhFhFf@f@h@`@t@j@bAt@d@Z~@f@hAd@NHLHLHJLLR^j@v@tAhApBZd@" },
  HB: { meters:16652,seconds:1628.6,line:"gbqgF}nrfWIxAkDc@oFi@EAoENa@BcP`AwLt@i@D[Bc@CMEKEIIIKEGGSSLYPw@^cB^eBPcD\\_A@_AEeEUaDU}@KWGWEQGmCaAOG_DkAeA]KEkA]e@MSEwCc@}@Mg@CeAEeAAcBBuBJs@Fk@D_@D]FgDr@mEd@c@D}He@WGy@SiCw@oB}@iAm@yAaA}B{AeBkAgEqC_BeAgDaCkCsB_DwCaC_Da@s@Yc@oJyNKKEG_@i@CC{FqIsJsNqJoNmCmEgBeCSWkBiCWWWQIGMGYKoFsAm@Sg@a@u@i@CCgGwEKGc@WcFeAiI{A{G{AwBaAiKyE}DaCc@a@QOOOMSIKc@{@u@cBm@yAcCyFe@aAk@w@oAa@kFcA_GiBd@c@~@a@|@e@d@g@Xk@\\sAXeDE}BSwB_AsGQqACu@HuAGaAKm@cAiCY}@Gk@@mAb@gBPs@d@{BReB?sAMcGD{@z@gB~AsClA{@~@k@`@cA@iA?{@RwB`@}Ad@wALmAAcAa@{HIw@QY[c@a@[K]A_@@SNa@d@YNi@Kw@K[Q]Qm@AOB_@Xs@j@aA?g@Kq@WYWA[F}@Ze@Ri@Cc@YSUCWJWTKp@Az@IVWNo@Xw@`@]\\k@Lk@?m@KUUKa@CQQEc@@c@?AR[TIjBGj@OV[Fs@S[[AkAXYDQGE[NaAt@sFFIRYl@WtDy@`@Kf@QdAs@h@m@|D{EhBoBbAs@z@Y~@Kv@Gh@Mn@W~BwAxAq@lB{@z@QbCK|BKn@DrA\\bAAlDM|HSdBQjBYlDu@v@E`AHl@IrAe@nEyCvA_BbBwAKSM[ISKUm@aA}CmEmAaB_@c@y@_Aw@_AQW[e@w@aAy@_Aw@_AU[IOKUKUGWIc@YyA_@cBMk@I[ISI[M[m@eAQ]Sa@KYIUEUUy@Ka@MYCCIMOMQQUMSM_@KWCM?SBUDULKJQRWb@s@vAUd@GZALARAH?LFjABh@A\\?XCTCTETOb@KVORQVQNOJID]JSDaIlAUFOFSH_@N[J]FQDS@YBCg@CUEQMYO[qB_ESg@Y}CGM}B}@]YW_@CKOq@g@wC]kAKOc@m@}AeBa@aAa@_Aa@k@y@mBaAoBUWKKKi@_AeEO_AuCmA}@KmAEyCwA_C{AcC_Ae@Ym@m@WyAgA_D]NOLUF[Ba@Am@Co@Io@?w@ASLMVUDOEOMK[OE}@Qk@U[Wa@Iq@Eq@Mo@S{@c@]OMI" },
  HC: { meters:11437,seconds:874.3,line:"gbqgF}nrfWIxAkDc@oFi@EAoENa@BcP`AwLt@i@D[Bc@CMEKEIIIKEGGSSLYPw@^cB^eBPcD\\_A@_AEeEUaDU}@KWGWEQGmCaAOG_DkAeA]KEkA]e@MSEwCc@}@Mg@CeAEeAAcBBuBJs@Fk@D_@D]FgDr@mEd@c@D}He@WGy@SiCw@oB}@iAm@yAaA}B{AeBkAgEqC_BeAgDaCkCsB_DwCaC_Da@s@Yc@oJyNKKEG_@i@CC{FqIsJsNqJoNmCmEgBeCSWkBiCWWWQIGMGYKoFsAm@Sg@a@u@i@CCgGwEKGc@WcFeAiI{A{G{AwBaAiKyE}DaCc@a@QOOOMSIKc@{@u@cBm@yAcCyFe@aAk@w@oAa@kFcA_GiBd@c@~@a@|@e@d@g@Xk@\\sAXeDE}BSwB_AsGQqACu@HuAGaAKm@cAiCY}@Gk@@mAb@gBPs@d@{BReB?sAMcGD{@z@gB~AsClA{@~@k@`@cA@iA?{@RwB`@}Ad@wALmAAcAa@{HIw@QY[c@a@[K]A_@@SNa@d@YNi@Kw@K[Q]Qm@AOB_@Xs@j@aA?g@Kq@WYWA[F}@Ze@Ri@Cc@YSUCWJWTKp@Az@IVWNo@Xw@`@]\\k@Lk@?m@KUUKa@CQQEc@@c@?AR[TIjBGj@OV[Fs@S[[AkAXYDQGE[NaAt@sFFIRYl@WtDy@`@Kf@QdAs@h@m@|D{EhBoBbAs@z@Y~@Kv@Gh@Mn@WnBmA" },
};
const sameStop={meters:0,seconds:0,line:""};
export function road(from:Stop,to:Stop):Segment{
  if(from===to)return sameStop;
  const result=table[from+to];
  if(!result)throw new Error("운행 구간이 등록되지 않았습니다.");
  return result;
}
export const driveMinutes=(segment:Segment)=>Math.ceil(segment.seconds/60);
export const km=(meters:number)=>(meters/1000).toFixed(1)+" km";

// OSRM polyline5. No coordinate rounding is used to calculate distance.
export function roadPath(segment:Segment) {
  const encoded=segment.line;
  let cursor=0,lat=0,lng=0;
  const points:{lat:number;lng:number}[]=[];
  function delta(){
    let bits=0,shift=0,chunk;
    do{
      chunk=encoded.charCodeAt(cursor++)-63;
      bits|=(chunk&31)<<shift;shift+=5;
    }while(chunk>=32);
    return bits&1?~(bits>>1):bits>>1;
  }
  while(cursor<encoded.length){
    lat+=delta();lng+=delta();
    points.push({lat:lat/100000,lng:lng/100000});
  }
  return points;
}
