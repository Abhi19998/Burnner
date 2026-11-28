using System;

namespace RFPV3;

public static class Constants
{
	public enum OperationType : uint
	{
		Signature,
		Erase,
		Program,
		Verify,
		Program_Option,
		Verify_Option,
		Checksum,
		Create_New,
		Read_Memory,
		Read_BlockInfo,
		Read_Option,
		Blank_Check,
		ReadModifyWrite,
		SWAS_Recover,
		Initialize,
		TransitState
	}

	public enum MessageMode : uint
	{
		Normal,
		Success,
		Error,
		Warn
	}

	public enum FlashStatusType : uint
	{
		Clear,
		Operation,
		NormalEnd,
		AbnormalEnd,
		Cancel
	}

	public enum EraseOptionType : uint
	{
		EraseBlock,
		EraseAll,
		EraseChip
	}

	public enum VerifyOptionType : uint
	{
		VerifyOPT_ReadCommand,
		VerifyOPT_VerifyCommand
	}

	public enum SecurityModeType : uint
	{
		Command,
		IDAuthen
	}

	public enum ResetPinLvlType : uint
	{
		Low,
		High
	}

	public enum ToolConnectModeType : uint
	{
		RFPSet,
		UserSet
	}

	public enum ReadBlockBmpType : uint
	{
		Determined,
		Indeterminate
	}

	public enum SVRModeType : uint
	{
		NoSet,
		UseFile,
		Disable
	}

	public enum ReadType
	{
		IntelHex,
		SRecord,
		Binary,
		Show
	}

	public enum AccessWindowControlType
	{
		Outside,
		Inside
	}

	public enum SetAuthenticationLevelType
	{
		None,
		AL2,
		AL1
	}

	public enum CertificateVerificationMethodType
	{
		Signature,
		CRC
	}

	[Flags]
	public enum SelectedFileMode : uint
	{
		NONE = 0u,
		IMAGE = 1u,
		SECURE = 2u,
		ENCRYPT = 4u
	}

	public enum DlmStateType : uint
	{
		BLANK = 0u,
		CM = 1u,
		SSD = 2u,
		NSECSD = 3u,
		DPL = 4u,
		LCK_DBG = 5u,
		LCK_BOOT = 6u,
		RMA_REQ = 7u,
		RMA_ACK = 8u,
		RMA_RET = 9u,
		OEM_PL2 = 18u,
		OEM_PL1 = 19u,
		OEM_PL0 = 20u
	}

	public static class EnumDefines
	{
		public static DlmStateType[] FlashOptionDlmStateTypesRA6 = new DlmStateType[5]
		{
			DlmStateType.SSD,
			DlmStateType.NSECSD,
			DlmStateType.DPL,
			DlmStateType.LCK_DBG,
			DlmStateType.LCK_BOOT
		};

		public static DlmStateType[] FlashOptionDlmStateTypesRA8 = new DlmStateType[4]
		{
			DlmStateType.OEM_PL2,
			DlmStateType.OEM_PL1,
			DlmStateType.OEM_PL0,
			DlmStateType.LCK_BOOT
		};
	}

	[Flags]
	public enum AutoProcedureActions : uint
	{
		None = 0u,
		EraseChip = 1u,
		EraseAll = 2u,
		EraseRange = 4u,
		Write = 0x10u,
		Verify = 0x20u,
		WriteFlashOptions = 0x100u,
		VerifyFlashOptions = 0x200u,
		ChecksumDevice = 0x1000u,
		ChecksumFile = 0x2000u
	}

	[Flags]
	public enum AutoProcedureFlags : uint
	{
		None = 0u,
		NoAutoErase = 0x40u,
		UseVerifyCommand = 0x80u,
		FillCode = 0x1000u,
		FillData = 0x2000u,
		SkipIDVerify = 0x20000u,
		IgnoreRange = 0x1000000u,
		AreaChecksum = 0x2000000u,
		WithHeader = 0x80000u
	}

	[Flags]
	public enum OemRootKeyFlags : uint
	{
		None = 0u,
		Protection = 1u
	}

	public enum AuthenticationLevelType : uint
	{
		None = 0u,
		AL0 = 4u,
		AL1 = 3u,
		AL2 = 2u
	}

	public enum DeviceType : uint
	{
		DEVTYPE_RX = 1u,
		DEVTYPE_RH850 = 2u,
		DEVTYPE_RL78 = 3u,
		DEVTYPE_RL78C = 8u,
		DEVTYPE_RL78LP = 4u,
		DEVTYPE_SYNERGY = 5u,
		DEVTYPE_RE = 6u,
		DEVTYPE_RA = 7u,
		DEVTYPE_DA = 9u,
		DEVTYPE_TOUCHIC = 10u,
		DEVTYPE_RCARW = 20u
	}

	public enum AreaType : uint
	{
		AREA_NULL = 0u,
		AREA_CHIP = uint.MaxValue,
		AREA_ALL = 16777215u,
		AREA_CODE1 = 1u,
		AREA_CODE2 = 2u,
		AREA_CODE3 = 4u,
		AREA_CODE4 = 8u,
		AREA_DATA1 = 16u,
		AREA_DATA2 = 32u,
		AREA_DATA3 = 64u,
		AREA_DATA4 = 128u,
		AREA_USERBOOT1 = 256u,
		AREA_USERBOOT2 = 257u,
		AREA_CONFIG1 = 65536u,
		AREA_CONFIG2 = 65537u,
		AREA_CONFIG3 = 65538u,
		AREA_CONFIG4 = 65539u,
		AREA_CONFIG_OTP1 = 196608u,
		AREA_CONFIG_OTP2 = 196609u,
		AREA_CONFIG_OTP3 = 196610u,
		AREA_CONFIG_OTP4 = 196611u,
		AREA_SECURITY = 131072u,
		AREA_BLOCKPROT1 = 262144u,
		AREA_BLOCKPROT2 = 262145u,
		AREA_BLOCKPROT3 = 262146u,
		AREA_BLOCKPROT4 = 262147u,
		AREA_ERASECOUNTER1 = 2097152u,
		AREA_ERASECOUNTER2 = 2097153u,
		AREA_ERASECOUNTER3 = 2097154u,
		AREA_ERASECOUNTER4 = 2097155u,
		AREA_ERASECOUNTER5 = 2097156u,
		AREA_ERASECOUNTER6 = 2097157u,
		AREA_ERASECOUNTER7 = 2097158u,
		AREA_ERASECOUNTER8 = 2097159u,
		AREA_PRODUCT = 1048576u,
		AREA_OPTION = 16777216u,
		AREA_USERKEY = 268435456u,
		AREA_HCU = 2147483648u,
		AREA_EXTERNAL1 = 1073741824u
	}

	public enum ToolType : uint
	{
		COMMTYPE_COMPORT = 1u,
		COMMTYPE_USB = 3u,
		COMMTYPE_E1 = 10u,
		COMMTYPE_E20 = 11u,
		COMMTYPE_E2 = 12u,
		COMMTYPE_E2L = 13u,
		COMMTYPE_JLINK = 100u
	}

	public enum ToolInterfaceType : uint
	{
		IFTYPE_UART1 = 1u,
		IFTYPE_UART2 = 2u,
		IFTYPE_CSI = 3u,
		IFTYPE_USB = 4u,
		IFTYPE_FINE = 5u,
		IFTYPE_SWD = 10u
	}

	public enum ModeEntryType : uint
	{
		MODEENTRY_DEFAULT = 1u,
		MODEENTRY_MANUAL = 2u,
		MODEENTRY_RX610 = 16u,
		MODEENTRY_RX620 = 17u,
		MODEENTRY_RH850_E1 = 32u,
		MODEENTRY_RH850_E2 = 33u
	}

	public enum ProcPid : uint
	{
		RPID_OPEN = 1u,
		RPID_CONNECT = 2u,
		RPID_SETUP = 3u,
		RPID_BLANKCHECK = 4u,
		RPID_ERASE = 5u,
		RPID_ERASECHIP = 11u,
		RPID_WRITE = 6u,
		RPID_ERASEWRITE = 7u,
		RPID_READ = 8u,
		RPID_CHECKSUM = 9u,
		RPID_VERIFY = 10u,
		RPID_CLOSE = 20u
	}

	public enum EndianType : uint
	{
		RFLG_ENDIAN_LITTLE = 2u,
		RFLG_ENDIAN_BIG = 4u
	}

	public enum ChecksumOptionType : uint
	{
		SUMTYPE_CRC32 = 2u,
		SUMTYPE_CRC16 = 8u,
		SUMTYPE_ADD32 = 1u,
		SUMTYPE_SUB16 = 4u,
		SUMTYPE_ADD16 = 32u
	}

	public enum OptionDataType : uint
	{
		OPTTYPE_OPBT = 1u,
		OPTTYPE_OPBTEX = 2u,
		OPTTYPE_FAW = 16u,
		OPTTYPE_FAWFLAG = 17u,
		OPTTYPE_PROTECT = 32u,
		OPTTYPE_ID = 48u,
		OPTTYPE_CFPW = 64u,
		OPTTYPE_DFPW = 65u,
		OPTTYPE_LOCKBIT = 80u,
		OPTTYPE_OTP = 96u,
		OPTTYPE_DLM = 112u,
		OPTTYPE_BOUNDARY = 113u,
		OPTTYPE_BLANKKEY = 128u,
		OPTTYPE_SECKEY = 130u,
		OPTTYPE_NONSECKEY = 131u,
		OPTTYPE_RMAKEY = 135u,
		OPTTYPE_RMAACKKEY = 136u,
		OPTTYPE_SECURITY = 256u,
		OPTTYPE_READPROTECTION = 512u,
		OPTTYPE_READPROTECTIONFLAG = 513u,
		OPTTYPE_EXTRAOPTION = 528u,
		OPTTYPE_EXTRAOPTIONFLAG = 529u,
		OPTTYPE_AL2KEY = 146u,
		OPTTYPE_AL1KEY = 147u,
		OPTTYPE_OEMROOTKEY0 = 768u,
		OPTTYPE_OEMROOTKEY1 = 771u,
		OPTTYPE_OEMROOTKEY2 = 772u,
		OPTTYPE_OEMROOTKEY3 = 773u,
		OPTTYPE_OEMROOTKEYFLAG = 769u,
		OPTTYPE_KEYCERT = 784u,
		OPTTYPE_CODECERT = 800u,
		OPTTYPE_ARCCONFIG = 560u,
		OPTTYPE_LOCKBITOPT = 544u,
		OPTTYPE_CPUFLAG = 1280u
	}

	public enum ProtectDataType : uint
	{
		PROTECT_ERASE = 1u,
		PROTECT_WRITE = 2u,
		PROTECT_READ = 4u,
		PROTECT_IDMODE = 8u,
		PROTECT_BOOTAREA = 16u,
		PROTECT_CHIPERASE = 32u,
		PROTECT_ICUS = 65536u,
		PROTECT_CONNECT = 268435456u,
		PROTECT_TESTMODE = 256u,
		PROTECT_AL2 = 2097152u,
		PROTECT_AL1 = 4194304u,
		PROTECT_LCKBOOT = 1048576u
	}

	public enum ResetSignalType : uint
	{
		RFLG_COM_RESET_RTS = 0x1000000u,
		RFLG_COM_RESET_RTS_INVERT = 0x2000000u,
		RFLG_COM_RESET_DTR = 0x4000000u,
		RFLG_COM_RESET_DTR_INVERT = 0x8000000u
	}
}
